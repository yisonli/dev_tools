import assert from 'node:assert/strict'
import test from 'node:test'
import { decryptAesGcm, encryptAesGcm, parseAesKey, readAesGcmEnvelope } from '../src/utils/aes-gcm.js'

const fixture = new Uint8Array(16).fill(7)

test('AES-GCM authenticates Unicode and empty plaintext with a fresh nonce', async () => {
  for (const text of ['\uFEFF本地工具 🔐', '']) {
    const first = readAesGcmEnvelope(await encryptAesGcm(text, fixture))
    const second = readAesGcmEnvelope(await encryptAesGcm(text, fixture))
    assert.notDeepEqual(first.subarray(0, 12), second.subarray(0, 12))
    assert.equal(await decryptAesGcm(first, fixture), text)
    await assert.rejects(decryptAesGcm(first, new Uint8Array(16)))
    first[first.length - 1] ^= 1
    await assert.rejects(decryptAesGcm(first, fixture))
  }
})

test('AES validates raw key byte lengths and rejects malformed envelopes', () => {
  assert.equal(parseAesKey('密'.repeat(8), 'UTF8').length, 24)
  assert.equal(parseAesKey('密'.repeat(16), 'UTF8'), null)
  assert.equal(parseAesKey('z0'.repeat(16), 'Hex'), null)
  assert.equal(readAesGcmEnvelope('aes-gcm:v1:AAAA'), null)
})
