<template>
  <div class="max-w-4xl mx-auto">
    <div class="bg-white rounded-lg shadow-lg p-6">
      <div class="mb-6">
        <h2 class="text-2xl font-bold text-gray-800 mb-2">DES / 3DES 加密与解密（旧版兼容）</h2>
        <p class="text-gray-600">
          DES 和 3DES 仅用于兼容已有数据。新数据请使用 AES-GCM。
        </p>
      </div>

      <!-- 配置选项 -->
      <div class="mb-6 p-4 bg-gray-50 rounded-lg">
        <h3 class="text-lg font-semibold text-gray-700 mb-4">加密配置</h3>
        <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-2">
              加密算法
            </label>
            <select v-model="algorithm" class="input-field">
              <option value="DES">DES（旧版兼容）</option>
              <option value="TripleDES">3DES（旧版兼容）</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-2">
              加密模式
            </label>
            <select v-model="mode" class="input-field">
              <option value="CBC">CBC</option>
              <option value="ECB">ECB（旧版兼容，不安全）</option>
              <option value="CFB">CFB</option>
              <option value="OFB">OFB</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-2">
              填充方式
            </label>
            <select v-model="padding" class="input-field">
              <option value="Pkcs7">PKCS7</option>
              <option value="Iso97971">ISO 97971</option>
              <option value="AnsiX923">ANSI X923</option>
              <option value="NoPadding">No Padding</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-2">
              密文格式（输入和输出）
            </label>
            <select v-model="outputFormat" class="input-field">
              <option value="Base64">Base64</option>
              <option value="Hex">十六进制</option>
            </select>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- 加密部分 -->
        <div class="space-y-4">
          <h3 class="text-lg font-semibold text-gray-700">加密</h3>
          
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-2">
              密钥 (Key)
              <span class="text-xs text-gray-500">{{ getKeyDescription() }}</span>
            </label>
            <input
              v-model="encryptKey"
              type="text"
              :placeholder="getKeyPlaceholder()"
              class="input-field font-mono"
            />
          </div>

          <div v-if="mode !== 'ECB'">
            <label class="block text-sm font-medium text-gray-700 mb-2">
              初始向量 (IV)
              <span class="text-xs text-gray-500">必填，8 字节 UTF-8</span>
            </label>
            <input
              v-model="encryptIv"
              type="text"
              placeholder="请输入8字节初始向量"
              class="input-field font-mono"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700 mb-2">
              明文
            </label>
            <textarea
              v-model="plainText"
              placeholder="请输入要加密的文本..."
              class="textarea-field h-32"
            ></textarea>
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700 mb-2">
              加密结果
            </label>
            <textarea
              v-model="encryptedText"
              readonly
              class="textarea-field h-32 bg-gray-50 font-mono text-sm"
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
              :disabled="!plainText || !encryptKey"
            >
              加密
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
            <label class="block text-sm font-medium text-gray-700 mb-2">
              密钥 (Key)
            </label>
            <input
              v-model="decryptKey"
              type="text"
              :placeholder="getKeyPlaceholder()"
              class="input-field font-mono"
            />
          </div>

          <div v-if="mode !== 'ECB'">
            <label class="block text-sm font-medium text-gray-700 mb-2">
              初始向量 (IV)
              <span class="text-xs text-gray-500">必填，8 字节 UTF-8</span>
            </label>
            <input
              v-model="decryptIv"
              type="text"
              placeholder="请输入8字节初始向量"
              class="input-field font-mono"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700 mb-2">
              密文
            </label>
            <textarea
              v-model="cipherText"
              placeholder="请输入要解密的密文..."
              class="textarea-field h-32 font-mono text-sm"
            ></textarea>
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700 mb-2">
              解密结果
            </label>
            <textarea
              v-model="decryptedText"
              readonly
              class="textarea-field h-32 bg-gray-50"
              placeholder="解密结果将显示在这里..."
            ></textarea>
          </div>

          <div v-if="decryptError" role="alert" class="text-red-600 text-sm">
            {{ decryptError }}
          </div>

          <div class="flex space-x-2">
            <button
              @click="decryptText"
              class="btn btn-primary"
              :disabled="!cipherText || !decryptKey"
            >
              解密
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
            生成随机密钥
          </button>
          <button
            v-if="mode !== 'ECB'"
            @click="generateRandomIv"
            class="btn btn-secondary text-sm"
          >
            生成随机IV
          </button>
          <button
            @click="testWithExample"
            class="btn btn-secondary text-sm"
          >
            使用示例数据
          </button>
        </div>
      </div>

      <!-- 安全警告 -->
      <div class="mt-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
        <div class="flex items-start">
          <svg class="w-5 h-5 text-yellow-600 mt-0.5 mr-2" fill="currentColor" viewBox="0 0 20 20">
            <path fill-rule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clip-rule="evenodd"></path>
          </svg>
          <div>
            <h4 class="font-semibold text-yellow-800">安全警告</h4>
            <p class="text-sm text-yellow-700 mt-1">
              DES 和 3DES 均不适用于新的加密用途。这些旧模式不验证密文完整性，不能可靠检测错误密钥或篡改；ECB 还会暴露数据中的重复模式。
            </p>
          </div>
        </div>
      </div>

      <!-- 说明文档 -->
      <div class="mt-4 p-4 bg-blue-50 rounded-lg">
        <h4 class="font-semibold text-blue-800 mb-2">使用说明：</h4>
        <ul class="text-sm text-blue-700 space-y-1">
          <li>• DES密钥长度：8字节（64位，实际56位有效）</li>
          <li>• 3DES密钥长度：16字节或24字节</li>
          <li>• 除 ECB 外，必须手动输入原 IV 或为兼容加密生成 IV。若旧版加密时省略了 IV，请手动输入 8 个 ASCII 数字 0。</li>
          <li>• 解密旧版数据时，请选择与加密时一致的算法、模式、填充和密文格式。</li>
          <li>• 所有操作在本地完成，密钥和数据不会发送到服务器</li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script>
import CryptoJS from 'crypto-js'
import { copyText, notify } from '../../utils/clipboard.js'

export default {
  name: 'DesTool',
  data() {
    return {
      algorithm: 'DES',
      mode: 'CBC',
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
  methods: {
    getKeyDescription() {
      return this.algorithm === 'DES' ? '8字节（64位）' : '16字节或24字节'
    },
    
    getKeyPlaceholder() {
      return this.algorithm === 'DES' ? '请输入8字节密钥' : '请输入16或24字节密钥'
    },
    
    encryptText() {
      try {
        this.encryptError = ''
        this.encryptedText = ''
        
        if (!this.plainText || !this.encryptKey) {
          this.encryptError = '请输入明文和密钥'
          return
        }

        // 验证密钥长度
        if (!this.validateKeyLength(this.encryptKey, 'encryptError')) {
          return
        }

        // 准备密钥和IV
        const key = CryptoJS.enc.Utf8.parse(this.encryptKey)
        const iv = this.mode !== 'ECB' ? CryptoJS.enc.Utf8.parse(this.encryptIv) : undefined
        if (iv && iv.sigBytes !== 8) {
          this.encryptError = '请输入 8 字节 UTF-8 的 IV。'
          return
        }

        // 获取加密模式和填充方式
        const mode = CryptoJS.mode[this.mode]
        const padding = CryptoJS.pad[this.padding]

        // 加密配置
        const config = {
          mode: mode,
          padding: padding
        }

        if (iv) {
          config.iv = iv
        }

        // 执行加密
        let encrypted
        if (this.algorithm === 'DES') {
          encrypted = CryptoJS.DES.encrypt(this.plainText, key, config)
        } else {
          encrypted = CryptoJS.TripleDES.encrypt(this.plainText, key, config)
        }
        
        // 格式化输出
        if (this.outputFormat === 'Base64') {
          this.encryptedText = encrypted.toString()
        } else {
          this.encryptedText = encrypted.ciphertext.toString()
        }
        
      } catch {
        this.encryptError = '加密失败，请检查输入。'
        this.encryptedText = ''
      }
    },
    
    decryptText() {
      try {
        this.decryptError = ''
        this.decryptedText = ''
        
        if (!this.cipherText || !this.decryptKey) {
          this.decryptError = '请输入密文和密钥'
          return
        }

        // 验证密钥长度
        if (!this.validateKeyLength(this.decryptKey, 'decryptError')) {
          return
        }

        // 准备密钥和IV
        const key = CryptoJS.enc.Utf8.parse(this.decryptKey)
        const iv = this.mode !== 'ECB' ? CryptoJS.enc.Utf8.parse(this.decryptIv) : undefined
        if (iv && iv.sigBytes !== 8) {
          this.decryptError = '请输入 8 字节 UTF-8 的 IV。'
          return
        }

        // 获取加密模式和填充方式
        const mode = CryptoJS.mode[this.mode]
        const padding = CryptoJS.pad[this.padding]

        // 解密配置
        const config = {
          mode: mode,
          padding: padding
        }

        if (iv) {
          config.iv = iv
        }

        const text = this.cipherText.trim()
        const hex = this.outputFormat === 'Hex'
        const bytes = hex ? CryptoJS.enc.Hex.parse(text) : CryptoJS.enc.Base64.parse(text)
        if (!text || (hex ? text.length % 2 !== 0 || /[^0-9a-f]/i.test(text) : bytes.toString(CryptoJS.enc.Base64) !== text)) {
          this.decryptError = '旧版密文格式无效，请检查 Base64 或 Hex 选项。'
          return
        }
        const ciphertext = CryptoJS.lib.CipherParams.create({ ciphertext: bytes })
        // 执行解密
        let decrypted
        if (this.algorithm === 'DES') {
          decrypted = CryptoJS.DES.decrypt(ciphertext, key, config)
        } else {
          decrypted = CryptoJS.TripleDES.decrypt(ciphertext, key, config)
        }
        
        this.decryptedText = decrypted.toString(CryptoJS.enc.Utf8)
        
        if (!this.decryptedText) {
          this.decryptError = '解密失败：请检查密钥、IV或密文格式'
        }
        
      } catch {
        this.decryptError = '解密失败，请检查密钥、IV、填充和密文格式。'
        this.decryptedText = ''
      }
    },
    
    validateKeyLength(key, errorField) {
      const keyBytes = new TextEncoder().encode(key).length
      
      if (this.algorithm === 'DES') {
        if (keyBytes !== 8) {
          this[errorField] = 'DES密钥必须是8字节长度'
          return false
        }
      } else { // TripleDES
        if (keyBytes !== 16 && keyBytes !== 24) {
          this[errorField] = '3DES密钥必须是16字节或24字节长度'
          return false
        }
      }
      
      return true
    },
    
    generateRandomKey() {
      try {
        const bytes = this.algorithm === 'DES' ? 8 : 16
        const key = CryptoJS.lib.WordArray.random(bytes / 2).toString()
        this.encryptKey = key
        this.decryptKey = key
      } catch {
        notify('无法生成随机密钥。', 'error')
      }
    },

    generateRandomIv() {
      if (this.mode === 'ECB') return
      try {
        const iv = CryptoJS.lib.WordArray.random(4).toString()
        this.encryptIv = iv
        this.decryptIv = iv
      } catch {
        notify('无法生成随机 IV。', 'error')
      }
    },
    
    testWithExample() {
      this.generateRandomKey()
      this.generateRandomIv()
      this.plainText = '这是一个DES加密测试'
    },
    
    copyEncrypted() { return copyText(this.encryptedText) },
    copyDecrypted() { return copyText(this.decryptedText) },
    
    clearEncrypt() {
      this.plainText = ''
      this.encryptedText = ''
      this.encryptError = ''
    },
    
    clearDecrypt() {
      this.cipherText = ''
      this.decryptedText = ''
      this.decryptError = ''
    },
    resetResults() {
      this.encryptedText = ''
      this.decryptedText = ''
      this.encryptError = ''
      this.decryptError = ''
    }
  },
  watch: {
    algorithm: 'resetResults',
    mode: 'resetResults',
    padding: 'resetResults',
    outputFormat: 'resetResults'
  }
}
</script>
