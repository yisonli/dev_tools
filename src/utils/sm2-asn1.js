/**
 * SM2 密文编解码工具集
 * - ASN.1 DER 编解码 (GM/T 0003.4-2012)
 * - 点序列化模式 (非压缩/压缩/混合)
 */

import { sm2 } from 'sm-crypto'

const HEX = /^(?:[0-9a-f]{2})+$/i
const C1_PREFIX_MODE = {
  '02': 'compressed', '03': 'compressed',
  '04': 'uncompressed',
  '06': 'hybrid', '07': 'hybrid',
}
const C1_LENGTH = { compressed: 66, uncompressed: 130, hybrid: 130, raw: 128 }

// ========== 基础工具 ==========

function leftPad(input, num) {
  if (input.length >= num) return input
  return (new Array(num - input.length + 1)).join('0') + input
}

// ========== ASN.1 DER 编解码 ==========

function derEncodeLength(len) {
  if (len < 0x80) {
    return len.toString(16).padStart(2, '0')
  } else {
    const lenHex = len.toString(16)
    const numLenBytes = Math.ceil(lenHex.length / 2)
    return (0x80 + numLenBytes).toString(16).padStart(2, '0') +
      lenHex.padStart(numLenBytes * 2, '0')
  }
}

function derDecodeLength(hex, offset) {
  const first = parseInt(hex.substr(offset, 2), 16)
  if (first < 0x80) {
    return { length: first, nextOffset: offset + 2 }
  } else {
    const numLenBytes = first & 0x7f
    const length = parseInt(hex.substr(offset + 2, numLenBytes * 2), 16)
    return { length, nextOffset: offset + 2 + numLenBytes * 2 }
  }
}

function derEncodeInteger(hex) {
  if (hex.length % 2 !== 0) hex = '0' + hex
  hex = hex.replace(/^(?:00)+(?=[0-9a-f]{2})/i, '')
  const firstByte = parseInt(hex.substr(0, 2), 16)
  if (firstByte >= 0x80) hex = '00' + hex
  const lenBytes = hex.length / 2
  return '02' + derEncodeLength(lenBytes) + hex
}

function derEncodeOctetString(hex) {
  if (hex.length % 2 !== 0) hex = '0' + hex
  const lenBytes = hex.length / 2
  return '04' + derEncodeLength(lenBytes) + hex
}

/**
 * 将 SM2 加密的各部分编码为 ASN.1 DER 格式
 * SM2Cipher ::= SEQUENCE { INTEGER(x), INTEGER(y), OCTET STRING(hash), OCTET STRING(cipher) }
 */
export function sm2EncodeAsn1(c1x, c1y, c3, c2) {
  const derX = derEncodeInteger(c1x)
  const derY = derEncodeInteger(c1y)
  const derHash = derEncodeOctetString(c3)
  const derCipher = derEncodeOctetString(c2)
  const inner = derX + derY + derHash + derCipher
  const innerLen = inner.length / 2
  return '30' + derEncodeLength(innerLen) + inner
}

/**
 * 从 ASN.1 DER 格式解析 SM2 密文各部分
 */
export function sm2DecodeAsn1(asn1Hex) {
  if (!HEX.test(asn1Hex)) throw new Error('ASN.1 密文必须为十六进制')
  let pos = 0

  function readField(tag) {
    if (asn1Hex.slice(pos, pos + 2) !== tag) throw new Error('ASN.1 密文字段格式错误')
    const lengthByte = parseInt(asn1Hex.slice(pos + 2, pos + 4), 16)
    if (lengthByte === 0x80 || lengthByte > 0x84) throw new Error('ASN.1 密文长度无效')
    const { length, nextOffset } = derDecodeLength(asn1Hex, pos + 2)
    pos = nextOffset + length * 2
    if (!Number.isSafeInteger(pos) || pos > asn1Hex.length) throw new Error('ASN.1 密文长度无效')
    return asn1Hex.slice(nextOffset, pos)
  }

  function readCoordinate() {
    const value = readField('02')
    const coordinate = value.replace(/^(?:00)+(?=[0-9a-f]{2})/i, '')
    if (!value || parseInt(value.slice(0, 2), 16) >= 0x80 || coordinate.length > 64) {
      throw new Error('ASN.1 密文坐标无效')
    }
    return coordinate.padStart(64, '0')
  }

  const sequence = readField('30')
  if (pos !== asn1Hex.length) throw new Error('ASN.1 密文长度无效')
  pos -= sequence.length
  const c1x = readCoordinate()
  const c1y = readCoordinate()
  const c3 = readField('04')
  const c2 = readField('04')
  if (pos !== asn1Hex.length || c3.length !== 64 || !c2) throw new Error('ASN.1 密文长度无效')
  return { c1x, c1y, c3, c2 }
}

// ========== 点序列化模式 ==========

/**
 * 压缩 C1 点
 * @param {string} c1x - x坐标 (64字符hex)
 * @param {string} c1y - y坐标 (64字符hex)
 * @param {string} mode - 'uncompressed' | 'compressed' | 'hybrid' | 'raw'
 * @returns {string} 压缩后的C1 hex
 */
export function compressC1Point(c1x, c1y, mode) {
  if (mode === 'raw') return c1x + c1y
  const yIsEven = parseInt(c1y.slice(-1), 16) % 2 === 0

  if (mode === 'compressed') {
    const prefix = yIsEven ? '02' : '03'
    return prefix + c1x
  } else if (mode === 'hybrid') {
    const prefix = yIsEven ? '06' : '07'
    return prefix + c1x + c1y
  }
  // uncompressed fallback
  return '04' + c1x + c1y
}

/**
 * 解压缩 C1 点，还原为 x + y
 * 利用 sm-crypto 的曲线运算从 x 计算 y
 * @param {string} c1Hex - 压缩格式的C1
 * @returns {{ c1x: string, c1y: string }}
 */
export function decompressC1Point(c1Hex) {
  const prefix = c1Hex.slice(0, 2)
  const mode = C1_PREFIX_MODE[prefix]

  // 旧版密文的 x 坐标也可能恰好以点前缀开头。
  if (c1Hex.length === 128) {
    return { c1x: c1Hex.slice(0, 64), c1y: c1Hex.slice(64) }
  }
  if (!mode || c1Hex.length !== C1_LENGTH[mode]) throw new Error('无法识别的 C1 点格式')
  if (mode === 'compressed') {
    const { x, y } = decompressPointFromCurve(c1Hex)
    return { c1x: x, c1y: y }
  }

  const c1x = c1Hex.slice(2, 66)
  const c1y = c1Hex.slice(66)
  if (mode === 'hybrid' && compressC1Point(c1x, c1y, mode) !== c1Hex) {
    throw new Error('混合 C1 点的前缀与坐标不匹配')
  }
  return { c1x, c1y }
}

/**
 * 从压缩点的横坐标和前缀还原纵坐标
 */
function decompressPointFromCurve(compressedHex) {
  const prefix = compressedHex.substring(0, 2)
  const xHex = compressedHex.substring(2)

  // SM2 曲线参数
  const pHex = 'FFFFFFFEFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF00000000FFFFFFFFFFFFFFFF'
  const aHex = 'FFFFFFFEFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF00000000FFFFFFFFFFFFFFFC'
  const bHex = '28E9FA9E9D9F5E344D5A9E4BCF6509A7F39789F515AB8F92DDBCBD414D940E93'

  // 使用 BigInt 计算
  const p = BigInt('0x' + pHex)
  const a = BigInt('0x' + aHex)
  const b = BigInt('0x' + bHex)
  const x = BigInt('0x' + xHex)

  // y² = x³ + ax + b (mod p)
  let y2 = (x * x * x + a * x + b) % p
  if (y2 < 0n) y2 += p

  // 计算模平方根（p ≡ 3 mod 4 时，y = y^((p+1)/4) mod p）
  const exp = (p + 1n) / 4n
  let y = modPow(y2, exp, p)

  // 根据前缀选择正确的 y 值
  const yIsEven = y % 2n === 0n
  const wantEven = prefix === '02'

  if (yIsEven !== wantEven) {
    y = p - y
  }

  return {
    x: leftPad(xHex, 64),
    y: leftPad(y.toString(16), 64)
  }
}

/**
 * 模幂运算: base^exp mod m
 */
function modPow(base, exp, m) {
  let result = 1n
  base = base % m
  while (exp > 0n) {
    if (exp % 2n === 1n) {
      result = (result * base) % m
    }
    exp = exp / 2n
    base = (base * base) % m
  }
  return result
}

// ========== 格式自动检测 ==========

/**
 * 检测密文格式
 * @param {string} cipherHex - 密文 hex
 * @returns {'asn1' | 'plain'}
 */
export function detectCipherFormat(cipherHex) {
  if (!cipherHex || cipherHex.length < 2) return 'plain'
  // ASN.1 DER 的 SEQUENCE 标签固定为 0x30
  const firstByte = cipherHex.substring(0, 2).toLowerCase()
  if (firstByte !== '30') return 'plain'

  // 进一步验证：尝试 ASN.1 解析
  try {
    const { c1x, c1y } = sm2DecodeAsn1(cipherHex)
    return sm2.verifyPublicKey('04' + c1x + c1y) ? 'asn1' : 'plain'
  } catch {
    return 'plain'
  }
}

// ========== 签名格式转换 ==========

/**
 * 检测签名格式
 * @param {string} sigHex - 签名 hex
 * @returns {'raw' | 'der'}
 */
export function detectSignatureFormat(sigHex) {
  if (!sigHex) return 'raw'
  // raw R||S 固定 128 字符 (64字节)
  // ASN.1 DER 通常 140-146 字符
  if (sigHex.length === 128) return 'raw'
  if (sigHex.length > 128 && sigHex.substring(0, 2).toLowerCase() === '30') return 'der'
  return 'raw'
}

/**
 * ASN.1 DER 签名 → raw R||S (128字符)
 * @param {string} derHex - DER 编码的签名
 * @returns {string} raw R||S 格式签名
 */
export function derSignatureToRaw(derHex) {
  let pos = 0
  if (derHex.substr(pos, 2) !== '30') throw new Error('签名 DER 解析错误：期望 SEQUENCE')
  pos += 2
  const seqLen = derDecodeLength(derHex, pos)
  pos = seqLen.nextOffset

  // R
  if (derHex.substr(pos, 2) !== '02') throw new Error('签名 DER 解析错误：期望 INTEGER for R')
  pos += 2
  const rLen = derDecodeLength(derHex, pos)
  pos = rLen.nextOffset
  let r = derHex.substr(pos, rLen.length * 2)
  pos += rLen.length * 2
  r = r.replace(/^00+/, '') || '0'
  r = r.padStart(64, '0')

  // S
  if (derHex.substr(pos, 2) !== '02') throw new Error('签名 DER 解析错误：期望 INTEGER for S')
  pos += 2
  const sLen = derDecodeLength(derHex, pos)
  pos = sLen.nextOffset
  let s = derHex.substr(pos, sLen.length * 2)
  s = s.replace(/^00+/, '') || '0'
  s = s.padStart(64, '0')

  return r + s
}

/**
 * raw R||S 签名 → ASN.1 DER
 * @param {string} rawHex - 128字符的 raw R||S
 * @returns {string} DER 编码的签名
 */
export function rawSignatureToDer(rawHex) {
  if (rawHex.length !== 128) throw new Error('raw 签名长度应为 128 字符')
  const r = rawHex.substring(0, 64)
  const s = rawHex.substring(64, 128)
  const derR = derEncodeInteger(r)
  const derS = derEncodeInteger(s)
  const inner = derR + derS
  return '30' + derEncodeLength(inner.length / 2) + inner
}

/**
 * 签名格式统一：任意格式 → raw R||S
 */
export function normalizeSignature(sigHex) {
  const fmt = detectSignatureFormat(sigHex)
  if (fmt === 'der') return derSignatureToRaw(sigHex)
  return sigHex
}

/**
 * 签名格式统一：任意格式 → ASN.1 DER
 */
export function normalizeSignatureToDer(sigHex) {
  const fmt = detectSignatureFormat(sigHex)
  if (fmt === 'raw') return rawSignatureToDer(sigHex)
  return sigHex
}

// ========== 加密/解密封装 ==========

/**
 * SM2 加密（完整封装）
 * @param {string} msg - 明文
 * @param {string} publicKey - 公钥 (hex)
 * @param {object} options
 * @param {string} options.cipherEncoding - 'auto' | 'plain' | 'asn1'
 * @param {string} options.pointMarshalMode - 'uncompressed' | 'compressed' | 'hybrid' | 'raw'
 * @param {string} options.cipherSplicing - 'C1C3C2' | 'C1C2C3'
 * @returns {string} 加密后的密文 hex
 */
export function sm2EncryptFull(msg, publicKey, {
  cipherEncoding = 'asn1',
  pointMarshalMode = 'uncompressed',
  cipherSplicing = 'C1C3C2'
} = {}) {
  if (!msg.length) throw new Error('请输入明文')
  const key = publicKey.trim().toLowerCase()
  if (!HEX.test(key)) throw new Error('公钥必须为十六进制')
  const { c1x: keyX, c1y: keyY } = decompressC1Point(key)
  const uncompressedKey = '04' + keyX + keyY
  if (!sm2.verifyPublicKey(uncompressedKey)) throw new Error('无效的 SM2 公钥')

  // sm-crypto 的内部格式为无点前缀的 C1C3C2。
  const encrypted = sm2.doEncrypt(msg, uncompressedKey, 1)
  const c1x = encrypted.slice(0, 64)
  const c1y = encrypted.slice(64, 128)
  const c3 = encrypted.slice(128, 192)
  const c2 = encrypted.slice(192)

  if (cipherEncoding === 'asn1') {
    // ASN.1 编码：始终使用 x, y 分开存储
    return sm2EncodeAsn1(c1x, c1y, c3, c2)
  }
  const c1 = compressC1Point(c1x, c1y, pointMarshalMode)
  return c1 + (cipherSplicing === 'C1C2C3' ? c2 + c3 : c3 + c2)
}

/**
 * SM2 解密（完整封装）
 * @param {string} cipherText - 密文 (hex)
 * @param {string} privateKey - 私钥 (hex)
 * @param {object} options
 * @param {string} options.cipherEncoding - 'auto' | 'plain' | 'asn1'
 * @param {string} options.pointMarshalMode - 'uncompressed' | 'compressed' | 'hybrid' | 'raw'
 * @param {string} options.cipherSplicing - 'C1C3C2' | 'C1C2C3'
 * @returns {string} 解密后的明文
 */
export function sm2DecryptFull(cipherText, privateKey, {
  cipherEncoding = 'auto',
  pointMarshalMode = 'uncompressed',
  cipherSplicing = 'C1C3C2'
} = {}) {
  const hex = cipherText.trim().toLowerCase()
  const key = privateKey.trim()
  if (!HEX.test(hex)) throw new Error('密文必须为十六进制')
  if (!/^[0-9a-f]{1,64}$/i.test(key)) throw new Error('私钥必须为十六进制')
  const encoding = cipherEncoding === 'auto' ? detectCipherFormat(hex) : cipherEncoding
  const invalidCipher = '密文校验失败，请检查私钥、密文格式和拼接顺序'

  if (encoding === 'asn1') {
    const { c1x, c1y, c3, c2 } = sm2DecodeAsn1(hex)
    const plainText = decryptParts(c1x, c1y, c3, c2, key)
    if (plainText) return plainText
    throw new Error(invalidCipher)
  }

  const prefixMode = C1_PREFIX_MODE[hex.slice(0, 2)]
  const modes = ['raw']
  // 点前缀可能与旧版无前缀密文的首字节碰撞，以 C3 校验确定解析是否成功。
  if (prefixMode && (cipherEncoding === 'auto' || prefixMode === pointMarshalMode)) {
    modes.unshift(prefixMode)
  }
  for (const mode of modes) {
    const length = C1_LENGTH[mode]
    if (hex.length <= length + 64) continue
    let point
    try {
      point = decompressC1Point(hex.slice(0, length))
    } catch {
      continue
    }
    const rest = hex.slice(length)
    const c2First = cipherSplicing === 'C1C2C3'
    const c3 = c2First ? rest.slice(-64) : rest.slice(0, 64)
    const c2 = c2First ? rest.slice(0, -64) : rest.slice(64)
    const plainText = decryptParts(point.c1x, point.c1y, c3, c2, key)
    if (plainText) return plainText
  }
  throw new Error(invalidCipher)
}

function decryptParts(c1x, c1y, c3, c2, privateKey) {
  const c1 = c1x + c1y
  if (!sm2.verifyPublicKey('04' + c1)) return ''
  return sm2.doDecrypt(c1 + c3 + c2, privateKey, 1)
}
