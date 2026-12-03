import CryptoJS from 'crypto-js'

export const TOTP_PERIOD = 30
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export function decodeTotpSecret(value) {
  const normalized = value.replace(/\s/g, '').toUpperCase()
  const match = /^([A-Z2-7]+)(=*)$/.exec(normalized)
  if (!match) throw new Error('请输入有效的 Base32 密钥（字母 A–Z 和数字 2–7）。')
  const [, encoded, padding] = match
  const remainder = encoded.length % 8
  if (![0, 2, 4, 5, 7].includes(remainder) || (padding && padding.length !== 8 - remainder)) {
    throw new Error('Base32 密钥的长度或填充不正确。')
  }

  const bytes = new Uint8Array(Math.floor(encoded.length * 5 / 8))
  let buffer = 0, bits = 0, index = 0
  for (const char of encoded) {
    buffer = (buffer << 5) | alphabet.indexOf(char)
    bits += 5
    if (bits >= 8) {
      bits -= 8
      bytes[index++] = buffer >>> bits
      buffer &= (1 << bits) - 1
    }
  }
  if (buffer) throw new Error('Base32 密钥的末尾位不正确。')
  return CryptoJS.lib.WordArray.create(bytes)
}

export function generateTotp(key, step) {
  // RFC 4226: sign the 8-byte, big-endian counter and dynamically truncate the digest.
  const counter = CryptoJS.lib.WordArray.create([Math.floor(step / 0x100000000), step >>> 0])
  const { words } = CryptoJS.HmacSHA1(counter, key)
  const offset = words[4] & 0xf
  const byteAt = index => (words[index >>> 2] >>> (24 - (index % 4) * 8)) & 0xff
  const value = ((byteAt(offset) & 0x7f) << 24) | (byteAt(offset + 1) << 16) |
    (byteAt(offset + 2) << 8) | byteAt(offset + 3)
  return String(value % 1000000).padStart(6, '0')
}
