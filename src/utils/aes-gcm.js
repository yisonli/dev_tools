const prefix = 'aes-gcm:v1:'
const nonceLength = 12
const tagLength = 16
const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
const additionalData = encoder.encode(prefix)

export function parseAesKey(text, format) {
  let bytes
  if (format === 'Hex') {
    if (![32, 48, 64].includes(text.length) || /[^0-9a-f]/i.test(text)) return null
    bytes = Uint8Array.from(text.match(/../g), byte => Number.parseInt(byte, 16))
  } else {
    bytes = encoder.encode(text)
    // TextEncoder silently replaces unpaired surrogates; do not change raw key material.
    if (decoder.decode(bytes) !== text) return null
  }
  return [16, 24, 32].includes(bytes.length) ? bytes : null
}

export function hasAesGcm() {
  return Boolean(globalThis.crypto?.subtle && globalThis.crypto?.getRandomValues)
}

function encodeBase64(bytes) {
  const chunks = []
  for (let start = 0; start < bytes.length; start += 8192) {
    chunks.push(String.fromCharCode(...bytes.subarray(start, start + 8192)))
  }
  return btoa(chunks.join(''))
}

export function readAesGcmEnvelope(text) {
  if (!text.startsWith(prefix)) return null
  const encoded = text.slice(prefix.length)
  if (encoded.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) || /\s/.test(encoded)) return null
  const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0))
  if (bytes.length < nonceLength + tagLength || encodeBase64(bytes) !== encoded) return null
  return bytes
}

function parameters(iv) {
  return { name: 'AES-GCM', iv, additionalData, tagLength: tagLength * 8 }
}

export async function encryptAesGcm(plaintext, rawKey) {
  const plaintextBytes = encoder.encode(plaintext)
  if (decoder.decode(plaintextBytes) !== plaintext) throw new Error('Invalid UTF-8 input')
  const crypto = globalThis.crypto
  const nonce = crypto.getRandomValues(new Uint8Array(nonceLength))
  const key = await crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['encrypt'])
  const sealed = new Uint8Array(await crypto.subtle.encrypt(parameters(nonce), key, plaintextBytes))
  const envelope = new Uint8Array(nonceLength + sealed.length)
  envelope.set(nonce)
  envelope.set(sealed, nonceLength)
  return prefix + encodeBase64(envelope)
}

export async function decryptAesGcm(envelope, rawKey) {
  const subtle = globalThis.crypto.subtle
  const key = await subtle.importKey('raw', rawKey, 'AES-GCM', false, ['decrypt'])
  const opened = await subtle.decrypt(parameters(envelope.subarray(0, nonceLength)), key, envelope.subarray(nonceLength))
  return decoder.decode(opened)
}
