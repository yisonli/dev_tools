import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

/** GitHub Pages 项目页 base；独立域名使用相对资源路径。 */
function resolveBase(mode) {
  if (mode === 'github-pages') {
    const repo = process.env.GITHUB_REPOSITORY_NAME?.trim()
    if (repo && /^[a-zA-Z0-9_.-]+$/.test(repo)) return `/${repo}/`
    return '/dev_tools/'
  }
  return './'
}

const contentSecurityPolicy = [
  "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:", "font-src 'self'", "worker-src 'self' blob:",
  "connect-src 'self'", "base-uri 'none'", "form-action 'none'", "object-src 'none'",
].join('; ')

const staticSecurityPolicy = {
  name: 'static-security-policy',
  apply: 'build',
  transformIndexHtml: {
    order: 'pre',
    handler: html => ({
      html: html.replace(/\r\n/g, '\n'),
      tags: [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: contentSecurityPolicy }, injectTo: 'head-prepend' }],
    }),
  },
}

export default defineConfig(({ mode }) => ({
  plugins: [vue(), staticSecurityPolicy],
  optimizeDeps: { include: ['yaml', 'diff'] },
  base: resolveBase(mode),
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/node_modules\/(?:@codemirror|@lezer|codemirror)\//.test(id)) return 'editor'
        },
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 3000,
    open: true,
  },
  preview: { headers: { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' } },
}))
