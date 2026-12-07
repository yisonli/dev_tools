import { createContentRuntime } from './slot-runtime.js'
import './slot.css'

export const contentEnabled = import.meta.env.DEV && Boolean(import.meta.env.VITE_CONTENT_API_URL?.trim())
let runtime
export function getContentRuntime() {
  if (!contentEnabled) return null
  if (!runtime) runtime = createContentRuntime({ apiBase: import.meta.env.VITE_CONTENT_API_URL.trim(), siteId: 'dev-tools' })
  return runtime
}
