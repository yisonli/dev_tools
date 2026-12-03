<template>
  <div class="tool-panel space-y-6">
    <header>
      <p class="eyebrow">常用</p>
      <h2>2FA 验证码</h2>
      <p>输入账号开启两步验证时提供的 Base32 密钥，生成 6 位动态验证码。</p>
    </header>
    <div>
      <label for="totp-secret" class="field-label">2FA 密钥</label>
      <input id="totp-secret" v-model="secret" type="password" class="input-field font-mono"
        autocomplete="off" autocapitalize="off" :spellcheck="false" maxlength="1024"
        placeholder="粘贴 Base32 密钥" aria-describedby="totp-help" :aria-invalid="!!error" />
      <p id="totp-help" class="mt-2 text-sm text-gray-500">密钥仅在当前页面使用，不上传、不保存。请不要输入正在使用的 6 位验证码。</p>
      <p v-if="error" role="alert" class="mt-2 text-sm text-red-600">{{ error }}</p>
    </div>
    <section aria-labelledby="totp-label" class="space-y-3">
      <h3 id="totp-label" class="field-label">当前验证码</h3>
      <div class="flex flex-wrap items-center gap-4">
        <output for="totp-secret" aria-labelledby="totp-label" class="font-mono text-4xl font-semibold tracking-widest tabular-nums">{{ code || '------' }}</output>
        <button type="button" class="btn btn-secondary" :disabled="!code" @click="copyCode">复制验证码</button>
      </div>
      <p class="text-sm text-gray-500">{{ code ? `${secondsLeft} 秒后自动刷新` : '验证码每 30 秒更新，请确保设备时间准确。' }}</p>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { copyText } from '../../utils/clipboard.js'
import { decodeTotpSecret, generateTotp, TOTP_PERIOD } from '../../utils/totp.js'

const secret = ref('')
const now = ref(Date.now())
const seconds = computed(() => Math.floor(now.value / 1000))
const step = computed(() => Math.floor(seconds.value / TOTP_PERIOD))
const secondsLeft = computed(() => TOTP_PERIOD - seconds.value % TOTP_PERIOD)
const credential = computed(() => {
  if (!secret.value.trim()) return {}
  try { return { key: decodeTotpSecret(secret.value) } }
  catch (error) { return { error: error.message } }
})
const error = computed(() => credential.value.error)
const code = computed(() => credential.value.key ? generateTotp(credential.value.key, step.value) : '')

function updateTime() { now.value = Date.now() }
function copyCode() {
  updateTime()
  if (code.value) copyText(code.value)
}

let timer
onMounted(() => {
  timer = setInterval(updateTime, 200)
  document.addEventListener('visibilitychange', updateTime)
})
onUnmounted(() => {
  clearInterval(timer)
  document.removeEventListener('visibilitychange', updateTime)
})
</script>
