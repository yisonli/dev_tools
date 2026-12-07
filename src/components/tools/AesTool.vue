<template>
  <div class="max-w-4xl mx-auto">
    <div class="bg-white rounded-lg shadow-lg p-6">
      <div class="mb-6">
        <h2 class="text-2xl font-bold text-gray-800 mb-2">AES 加密/解密</h2>
        <p class="text-gray-600">
          默认使用 AES-GCM 进行认证加密。旧模式仅用于兼容已有数据。
        </p>
      </div>

      <!-- 配置选项 -->
      <div class="mb-6 p-4 bg-gray-50 rounded-lg">
        <h3 class="text-lg font-semibold text-gray-700 mb-4">加密配置</h3>
        <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label for="aes-mode" class="block text-sm font-medium text-gray-700 mb-2">
              加密模式
            </label>
            <select id="aes-mode" v-model="mode" class="input-field">
              <option value="GCM">GCM（推荐）</option>
              <option value="CBC">CBC（旧版兼容）</option>
              <option value="ECB">ECB（旧版兼容，不安全）</option>
              <option value="CFB">CFB（旧版兼容）</option>
              <option value="OFB">OFB（旧版兼容）</option>
              <option value="CTR">CTR（旧版兼容）</option>
            </select>
          </div>
          <div>
            <label for="aes-key-format" class="block text-sm font-medium text-gray-700 mb-2">原始密钥格式</label>
            <select id="aes-key-format" v-model="keyFormat" class="input-field">
              <option value="UTF8">UTF-8 文本</option>
              <option value="Hex">十六进制 (Hex)</option>
            </select>
          </div>
          <div v-if="!isGcm">
            <label for="aes-padding" class="block text-sm font-medium text-gray-700 mb-2">
              填充方式
            </label>
            <select id="aes-padding" v-model="padding" class="input-field">
              <option value="Pkcs7">PKCS7</option>
              <option value="Iso97971">ISO 97971</option>
              <option value="AnsiX923">ANSI X923</option>
              <option value="NoPadding">No Padding</option>
            </select>
          </div>
          <div v-if="!isGcm">
            <label for="aes-cipher-format" class="block text-sm font-medium text-gray-700 mb-2">
              密文格式（输入和输出）
            </label>
            <select id="aes-cipher-format" v-model="outputFormat" class="input-field">
              <option value="Base64">Base64</option>
              <option value="Hex">十六进制</option>
            </select>
          </div>
        </div>
        <p v-if="isGcm" class="mt-3 text-sm text-gray-600">
          每次加密自动生成 12 字节随机 nonce；密文包含 nonce 和认证标签，无需另填 IV 或选择填充。
        </p>
        <p v-if="isGcm && !gcmAvailable" role="alert" class="mt-2 text-sm text-red-700">
          当前环境不支持 Web Crypto。请使用支持的浏览器通过 HTTPS 或 localhost 打开本页。
        </p>
        <p v-if="!isGcm" class="mt-3 text-sm text-amber-800">
          旧模式不验证密文完整性，不能可靠检测错误密钥或篡改。新数据请使用 GCM。
        </p>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- 加密部分 -->
        <div class="space-y-4">
          <h3 class="text-lg font-semibold text-gray-700">加密</h3>
          
          <div>
            <label for="aes-encrypt-key" class="block text-sm font-medium text-gray-700 mb-2">
              原始密钥 (Key)
              <span class="text-xs text-gray-500">{{ keyHint }}</span>
            </label>
            <input
              id="aes-encrypt-key"
              v-model="encryptKey"
              type="password"
              autocomplete="off"
              spellcheck="false"
              placeholder="请输入原始密钥（不是口令）"
              class="input-field"
            />
          </div>
          <button type="button" class="btn btn-secondary text-sm" :disabled="!encryptKey" @click="copyText(encryptKey)">复制密钥</button>

          <div v-if="usesLegacyIv">
            <label for="aes-encrypt-iv" class="block text-sm font-medium text-gray-700 mb-2">
              初始向量 (IV)
              <span class="text-xs text-gray-500">必填，16 字节 UTF-8</span>
            </label>
            <input
              id="aes-encrypt-iv"
              v-model="encryptIv"
              type="text"
              placeholder="请输入初始向量..."
              class="input-field"
            />
          </div>

          <div>
            <label for="aes-plaintext" class="block text-sm font-medium text-gray-700 mb-2">
              明文
            </label>
            <textarea
              id="aes-plaintext"
              v-model="plainText"
              placeholder="请输入要加密的文本..."
              class="textarea-field h-32"
            ></textarea>
          </div>

          <div>
            <label for="aes-encrypted" class="block text-sm font-medium text-gray-700 mb-2">
              加密结果
            </label>
            <textarea
              id="aes-encrypted"
              v-model="encryptedText"
              readonly
              class="textarea-field h-32 bg-gray-50"
              placeholder="加密结果将显示在这里..."
            ></textarea>
          </div>

          <div v-if="encryptError" role="alert" class="text-red-600 text-sm">
            {{ encryptError }}
          </div>

          <div class="flex space-x-2">
            <button
              @click="encryptText"
              class="btn btn-primary"
              :disabled="encryptBusy || !encryptKey || (isGcm ? !gcmAvailable : !plainText)"
            >
              {{ encryptBusy ? '正在加密…' : '加密' }}
            </button>
            <button
              @click="copyEncrypted"
              class="btn btn-secondary flex items-center"
              :disabled="!encryptedText"
            >
              <svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path>
              </svg>
              复制
            </button>
            <button
              @click="clearEncrypt"
              class="btn btn-secondary"
            >
              清空
            </button>
          </div>
        </div>

        <!-- 解密部分 -->
        <div class="space-y-4">
          <h3 class="text-lg font-semibold text-gray-700">解密</h3>
          
          <div>
            <label for="aes-decrypt-key" class="block text-sm font-medium text-gray-700 mb-2">
              原始密钥 (Key)
              <span class="text-xs text-gray-500">{{ keyHint }}</span>
            </label>
            <input
              id="aes-decrypt-key"
              v-model="decryptKey"
              type="password"
              autocomplete="off"
              spellcheck="false"
              placeholder="请输入原始密钥（不是口令）"
              class="input-field"
            />
          </div>

          <div v-if="usesLegacyIv">
            <label for="aes-decrypt-iv" class="block text-sm font-medium text-gray-700 mb-2">
              初始向量 (IV)
              <span class="text-xs text-gray-500">必填，16 字节 UTF-8</span>
            </label>
            <input
              id="aes-decrypt-iv"
              v-model="decryptIv"
              type="text"
              placeholder="请输入初始向量..."
              class="input-field"
            />
          </div>

          <div>
            <label for="aes-ciphertext" class="block text-sm font-medium text-gray-700 mb-2">
              密文
            </label>
            <textarea
              id="aes-ciphertext"
              v-model="cipherText"
              :placeholder="isGcm ? '粘贴完整的 aes-gcm:v1: 密文' : '请输入所选格式的旧版密文'"
              class="textarea-field h-32"
            ></textarea>
          </div>

          <div>
            <label for="aes-decrypted" class="block text-sm font-medium text-gray-700 mb-2">
              解密结果
            </label>
            <textarea
              id="aes-decrypted"
              v-model="decryptedText"
              readonly
              class="textarea-field h-32 bg-gray-50"
              placeholder="解密结果将显示在这里..."
            ></textarea>
          </div>
          <p v-if="emptyDecrypted" role="status" class="text-gray-600 text-sm">认证通过，明文为空。</p>

          <div v-if="decryptError" role="alert" class="text-red-600 text-sm">
            {{ decryptError }}
          </div>

          <div class="flex space-x-2">
            <button
              @click="decryptText"
              class="btn btn-primary"
              :disabled="decryptBusy || !cipherText || !decryptKey || (isGcm && !gcmAvailable)"
            >
              {{ decryptBusy ? '正在解密…' : '解密' }}
            </button>
            <button
              @click="copyDecrypted"
              class="btn btn-secondary flex items-center"
              :disabled="!decryptedText"
            >
              <svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path>
              </svg>
              复制
            </button>
            <button
              @click="clearDecrypt"
              class="btn btn-secondary"
            >
              清空
            </button>
          </div>
        </div>
      </div>

      <!-- 工具按钮 -->
      <div class="mt-6 p-4 bg-gray-50 rounded-lg">
        <h4 class="font-semibold text-gray-700 mb-3">工具</h4>
        <div class="flex flex-wrap gap-2">
          <button
            @click="generateRandomKey"
            class="btn btn-secondary text-sm"
          >
            生成随机密钥（32 字节，Hex）
          </button>
          <button
            v-if="usesLegacyIv"
            @click="generateRandomIv"
            class="btn btn-secondary text-sm"
          >
            生成随机IV (16字节)
          </button>
        </div>
      </div>

      <!-- 说明文档 -->
      <div class="mt-8 p-4 bg-blue-50 rounded-lg">
        <h4 class="font-semibold text-blue-800 mb-2">使用说明：</h4>
        <ul class="text-sm text-blue-700 space-y-1">
          <li>• 密钥以原始字节使用，不做口令派生、不自动补齐，也不去除空白。</li>
          <li>• GCM 密文为 aes-gcm:v1: 加上 Base64 编码的数据；复制时请保留完整前缀。</li>
          <li>• 旧版密文须选择原模式、填充和密文格式，并手动填入原 IV（ECB 不需要 IV）。若当时省略了 IV，请手动输入 16 个 ASCII 数字 0。</li>
          <li>• 所有操作在本地完成，密钥和数据不会发送到服务器</li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script>
import CryptoJS from 'crypto-js'
import { decryptAesGcm, encryptAesGcm, hasAesGcm, parseAesKey, readAesGcmEnvelope } from '../../utils/aes-gcm.js'
import { copyText, notify } from '../../utils/clipboard.js'

function wordArray(bytes) {
  return CryptoJS.lib.WordArray.create(bytes)
}

function readLegacyCiphertext(text, format) {
  if (format === 'Hex') {
    return text.length % 2 === 0 && !/[^0-9a-f]/i.test(text) ? CryptoJS.enc.Hex.parse(text) : null
  }
  const bytes = CryptoJS.enc.Base64.parse(text)
  return bytes.toString(CryptoJS.enc.Base64) === text ? bytes : null
}

export default {
  name: 'AesTool',
  data() {
    return {
      mode: 'GCM',
      keyFormat: 'UTF8',
      gcmAvailable: hasAesGcm(),
      encryptRun: 0,
      decryptRun: 0,
      encryptBusy: false,
      decryptBusy: false,
      emptyDecrypted: false,
      padding: 'Pkcs7',
      outputFormat: 'Base64',
      
      encryptKey: '',
      encryptIv: '',
      plainText: '',
      encryptedText: '',
      encryptError: '',
      
      decryptKey: '',
      decryptIv: '',
      cipherText: '',
      decryptedText: '',
      decryptError: ''
    }
  },
  computed: {
    isGcm() { return this.mode === 'GCM' },
    usesLegacyIv() { return !this.isGcm && this.mode !== 'ECB' },
    keyHint() {
      return this.keyFormat === 'Hex' ? '32 / 48 / 64 个十六进制字符' : '16 / 24 / 32 字节 UTF-8'
    },
    encryptInputs() {
      return [this.mode, this.keyFormat, this.padding, this.outputFormat, this.encryptKey, this.encryptIv, this.plainText]
    },
    decryptInputs() {
      return [this.mode, this.keyFormat, this.padding, this.outputFormat, this.decryptKey, this.decryptIv, this.cipherText]
    }
  },
  methods: {
    legacyConfig(iv) {
      const config = { mode: CryptoJS.mode[this.mode], padding: CryptoJS.pad[this.padding] }
      if (!this.usesLegacyIv) return config
      try {
        const parsed = CryptoJS.enc.Utf8.parse(iv)
        return parsed.sigBytes === 16 ? { ...config, iv: parsed } : null
      } catch {
        return null
      }
    },

    async encryptText() {
      this.resetEncryptResult()
      const run = this.encryptRun
      const isGcm = this.isGcm
      try {
        const key = parseAesKey(this.encryptKey, this.keyFormat)
        if (!key) {
          this.encryptError = `密钥格式或长度无效：需要 ${this.keyHint}。`
          return
        }
        if (isGcm) {
          if (!this.gcmAvailable) {
            this.encryptError = '当前环境不支持 Web Crypto。'
            return
          }
          this.encryptBusy = true
          const result = await encryptAesGcm(this.plainText, key)
          if (run === this.encryptRun) this.encryptedText = result
          return
        }
        if (!this.plainText) {
          this.encryptError = '请输入明文。'
          return
        }
        const config = this.legacyConfig(this.encryptIv)
        if (!config) {
          this.encryptError = '请输入 16 字节 UTF-8 的 IV。'
          return
        }
        const { ciphertext } = CryptoJS.AES.encrypt(this.plainText, wordArray(key), config)
        this.encryptedText = ciphertext.toString(CryptoJS.enc[this.outputFormat])
      } catch {
        if (run === this.encryptRun) this.encryptError = '加密失败，请检查输入。'
      } finally {
        if (run === this.encryptRun) this.encryptBusy = false
      }
    },

    async decryptText() {
      this.resetDecryptResult()
      const run = this.decryptRun
      const isGcm = this.isGcm
      try {
        const key = parseAesKey(this.decryptKey, this.keyFormat)
        if (!key) {
          this.decryptError = `密钥格式或长度无效：需要 ${this.keyHint}。`
          return
        }
        const text = this.cipherText.trim()
        if (!text) {
          this.decryptError = '请输入密文。'
          return
        }
        if (isGcm) {
          if (!this.gcmAvailable) {
            this.decryptError = '当前环境不支持 Web Crypto。'
            return
          }
          const envelope = readAesGcmEnvelope(text)
          if (!envelope) {
            this.decryptError = '密文格式无效，请粘贴完整的 aes-gcm:v1: 密文。'
            return
          }
          this.decryptBusy = true
          const result = await decryptAesGcm(envelope, key)
          if (run === this.decryptRun) {
            this.decryptedText = result
            this.emptyDecrypted = result === ''
          }
          return
        }
        const config = this.legacyConfig(this.decryptIv)
        if (!config) {
          this.decryptError = '请输入 16 字节 UTF-8 的 IV。'
          return
        }
        const bytes = readLegacyCiphertext(text, this.outputFormat)
        if (!bytes) {
          this.decryptError = '旧版密文格式无效，请检查 Base64 或 Hex 选项。'
          return
        }
        const ciphertext = CryptoJS.lib.CipherParams.create({ ciphertext: bytes })
        const result = CryptoJS.AES.decrypt(ciphertext, wordArray(key), config).toString(CryptoJS.enc.Utf8)
        if (result) this.decryptedText = result
        else this.decryptError = '旧版解密失败，请检查密钥、IV、填充和密文格式。'
      } catch {
        if (run === this.decryptRun) {
          this.decryptError = isGcm ? '解密失败：密钥不匹配、密文未通过认证或明文不是有效 UTF-8。' : '旧版解密失败，请检查密钥、IV、填充和密文格式。'
        }
      } finally {
        if (run === this.decryptRun) this.decryptBusy = false
      }
    },

    generateRandomKey() {
      try {
        const key = CryptoJS.lib.WordArray.random(32).toString(CryptoJS.enc.Hex)
        this.keyFormat = 'Hex'
        this.encryptKey = key
        this.decryptKey = key
      } catch {
        notify('无法生成随机密钥。', 'error')
      }
    },

    generateRandomIv() {
      if (!this.usesLegacyIv) return
      try {
        const iv = CryptoJS.lib.WordArray.random(8).toString(CryptoJS.enc.Hex)
        this.encryptIv = iv
        this.decryptIv = iv
      } catch {
        notify('无法生成随机 IV。', 'error')
      }
    },

    copyText,
    copyEncrypted() { return copyText(this.encryptedText) },
    copyDecrypted() { return copyText(this.decryptedText) },

    resetEncryptResult() {
      this.encryptRun++
      this.encryptBusy = false
      this.encryptedText = ''
      this.encryptError = ''
    },

    resetDecryptResult() {
      this.decryptRun++
      this.decryptBusy = false
      this.decryptedText = ''
      this.emptyDecrypted = false
      this.decryptError = ''
    },

    clearEncrypt() {
      this.plainText = ''
      this.resetEncryptResult()
    },

    clearDecrypt() {
      this.cipherText = ''
      this.resetDecryptResult()
    }
  },
  watch: {
    encryptInputs: { handler: 'resetEncryptResult', flush: 'sync' },
    decryptInputs: { handler: 'resetDecryptResult', flush: 'sync' }
  }
}
</script>
