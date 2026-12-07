import assert from 'node:assert/strict'
import test from 'node:test'
import { sm2 } from 'sm-crypto'
import { sm2DecodeAsn1, sm2EncodeAsn1, sm2DecryptFull, sm2EncryptFull } from '../src/utils/sm2-asn1.js'

const privateKey = '1d'.padStart(64, '0')
const publicKey = sm2.getPublicKeyFromPrivateKey(privateKey)
const message = 'SM2 格式联调'

test('默认密文带 04 前缀并按 C1C3C2 拼接', () => {
  for (const key of [publicKey.toUpperCase(), publicKey.slice(2)]) {
    const cipher = sm2EncryptFull(message, key, { cipherEncoding: 'auto' })
    assert.match(cipher, /^04[0-9a-f]+$/)
    assert.equal(cipher.length, (97 + Buffer.byteLength(message)) * 2)
    assert.equal(sm2.doDecrypt(cipher.slice(2), privateKey, 1), message)
  }
})

test('普通密文的点格式和拼接顺序可加解密', () => {
  const points = {
    uncompressed: ['04', 65],
    compressed: ['0[23]', 33],
    hybrid: ['0[67]', 65],
    raw: ['', 64],
  }
  for (const [pointMarshalMode, [prefix, pointLength]] of Object.entries(points)) {
    for (const cipherSplicing of ['C1C3C2', 'C1C2C3']) {
      const options = { cipherEncoding: 'plain', pointMarshalMode, cipherSplicing }
      const cipher = sm2EncryptFull(message, publicKey, options)
      assert.match(cipher, new RegExp('^' + prefix + '[0-9a-f]+$'))
      assert.equal(cipher.length, (pointLength + 32 + Buffer.byteLength(message)) * 2)
      assert.equal(sm2DecryptFull(cipher, privateKey, options), message)
      assert.equal(sm2DecryptFull(cipher, privateKey, { cipherSplicing }), message)
    }
  }
})

test('旧版无前缀密文的 X 坐标以 04 开头时仍可解密', () => {
  const cipher = '046155677faedccf5a4bccadeaddcdec79b008655d15bae4422eb83011a0c37b41' +
    '3a845e78dd6c6810ab4fa5afbb2edd3a3289bd64dd83543068b4e5d774e0bc830' +
    'ea4968908443889df42d71db9b6ac1dfb92f18b91a4f99fd2dc744a91e2f6daf' +
    '382cd11fa33f4c7e6'
  assert.equal(sm2DecryptFull(cipher, privateKey), '旧版 SM2')
  assert.equal(sm2DecryptFull(cipher, privateKey, { cipherEncoding: 'plain' }), '旧版 SM2')
})

test('ASN.1 坐标按 DER 最短形式编码并恢复为 32 字节', () => {
  const c1x = '42'.padStart(64, '0')
  const c1y = '82'.repeat(32)
  const c3 = 'a0'.repeat(32)
  const c2 = '99'
  const cipher = sm2EncodeAsn1(c1x, c1y, c3, c2)
  assert.match(cipher, /^304b02014202210082/)
  assert.deepEqual(sm2DecodeAsn1(cipher), { c1x, c1y, c3, c2 })
  assert.throws(() => sm2DecodeAsn1(cipher + '00'), /长度无效/)

  const longMessage = message.repeat(16)
  const encrypted = sm2EncryptFull(longMessage, publicKey)
  assert.equal(sm2DecryptFull(encrypted, privateKey), longMessage)
  const tampered = encrypted.slice(0, -2) + (encrypted.endsWith('00') ? '01' : '00')
  assert.throws(() => sm2DecryptFull(tampered, privateKey), /校验失败/)
})

test('SM2 签名绑定原文和用户标识，支持 raw 和 DER', () => {
  for (const der of [false, true]) {
    const options = { der, hash: true, userId: 'dev-tools-test' }
    const sig = sm2.doSignature(message, privateKey, options)
    assert.equal(sm2.doVerifySignature(message, sig, publicKey, options), true)
    assert.equal(sm2.doVerifySignature(message + '!', sig, publicKey, options), false)
    assert.equal(sm2.doVerifySignature(message, sig, publicKey, { ...options, userId: 'different' }), false)
  }
})
