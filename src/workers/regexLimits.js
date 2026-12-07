// String sizes and regex offsets use JavaScript UTF-16 code units.
export const regexLimits = Object.freeze({
  pattern: 4096,
  text: 65536,
  replacement: 8192,
  matches: 250,
  matchGroups: 1000,
  matchChars: 131072,
  replaceChars: 131072,
  splitItems: 250,
  splitChars: 131072,
  debounceMs: 150,
  timeoutMs: 750
})

export function regexInputError({ pattern, text, replacement }) {
  if (pattern.length > regexLimits.pattern) return `正则表达式过长（上限 ${regexLimits.pattern}）。`
  if (text.length > regexLimits.text) return `测试文本过长（上限 ${regexLimits.text}）。`
  if (replacement.length > regexLimits.replacement) return `替换文本过长（上限 ${regexLimits.replacement}）。`
  return ''
}
