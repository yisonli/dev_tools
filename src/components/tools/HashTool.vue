<template>
  <div class="tool-panel space-y-6">
    <header><p class="eyebrow">加密</p><h2>哈希摘要</h2><p>输入内容仅在浏览器本地计算，不可逆。MD5 和 SHA-1 仅用于旧版兼容，不适用于安全校验；新用途请使用 SHA-256 或 SHA-512。</p></header>
    <div class="grid grid-cols-1 xl:grid-cols-2 gap-5">
      <section class="space-y-3">
        <label for="hash-input" class="field-label">输入内容</label>
        <textarea id="hash-input" v-model="input" class="textarea-field h-72 font-mono text-sm" placeholder="输入需要计算摘要的文本" @input="calculate" />
        <div class="flex flex-wrap gap-2">
          <button class="btn btn-secondary" type="button" @click="input = ''; calculate()">清空</button>
          <label class="btn btn-secondary cursor-pointer">读取文本文件<input class="sr-only" type="file" accept="text/*,.json,.yaml,.yml,.xml,.csv" @change="readFile" /></label>
        </div>
      </section>
      <section class="space-y-3">
        <div class="flex items-center justify-between"><label class="field-label">计算结果</label><span class="text-sm text-gray-500">{{ byteLength }} 字节</span></div>
        <div v-for="result in results" :key="result.name" class="hash-result">
          <strong>{{ result.name }}<small v-if="result.legacy" class="ml-2 text-amber-800">旧版兼容</small></strong><code>{{ result.value || '等待输入' }}</code>
          <button type="button" class="icon-button" :aria-label="`复制 ${result.name}`" title="复制" :disabled="!result.value" @click="copy(result.value)">复制</button>
        </div>
        <p v-if="error" role="alert" class="text-red-600 text-sm">{{ error }}</p>
      </section>
    </div>
  </div>
</template>

<script>
import CryptoJS from 'crypto-js'
import { copyText } from '../../utils/clipboard.js'

const algorithms = [
  { name: 'MD5', legacy: true, hash: CryptoJS.MD5 },
  { name: 'SHA-1', legacy: true, hash: CryptoJS.SHA1 },
  { name: 'SHA-256', hash: CryptoJS.SHA256 },
  { name: 'SHA-512', hash: CryptoJS.SHA512 },
]

function hashResults(input) {
  return algorithms.map(({ name, legacy, hash }) => ({ name, legacy, value: input ? hash(input).toString() : '' }))
}

export default {
  name: 'HashTool',
  data() { return { input: '', error: '', results: hashResults('') } },
  computed: { byteLength() { return new TextEncoder().encode(this.input).length } },
  methods: {
    calculate() {
      this.error = ''
      try {
        this.results = hashResults(this.input)
      } catch {
        this.results = hashResults('')
        this.error = '无法计算摘要，请检查输入文本。'
      }
    },
    readFile(event) {
      const file = event.target.files[0]
      if (!file) return
      this.error = ''
      try {
        const reader = new FileReader()
        reader.onload = () => { this.input = String(reader.result || ''); this.calculate() }
        reader.onerror = () => { this.error = '无法读取所选文件。' }
        reader.readAsText(file)
      } catch {
        this.error = '无法读取所选文件。'
      } finally {
        event.target.value = ''
      }
    },
    copy: copyText,
  },
}
</script>
