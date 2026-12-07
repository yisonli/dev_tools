import { regexInputError, regexLimits } from './regexLimits.js'

function advanceIndex(text, index, unicode) {
  return index + (unicode && text.codePointAt(index) > 0xffff ? 2 : 1)
}

function* findMatches(regex, text) {
  regex.lastIndex = 0
  let match
  while ((match = regex.exec(text)) !== null) {
    yield match
    if (!regex.global) return
    if (match[0] === '') regex.lastIndex = advanceIndex(text, regex.lastIndex, regex.unicode)
  }
}

function collectMatches(regex, text) {
  const matches = []
  let groupCount = 0
  let chars = 0
  for (const match of findMatches(regex, text)) {
    groupCount += match.length - 1
    for (const value of match) chars += value?.length ?? 0
    if (matches.length === regexLimits.matches || groupCount > regexLimits.matchGroups || chars > regexLimits.matchChars) {
      return { matches, matched: true, matchesCapped: true }
    }
    const [start, end] = match.indices[0]
    const groups = match.indices.slice(1).map((range, i) => range
      ? { start: range[0], end: range[1], text: match[i + 1] }
      : null)
    matches.push({ start, end, text: match[0], groups })
  }
  return { matches, matched: matches.length > 0, matchesCapped: false }
}

// Compile JS replacement-string tokens once; the capture layout is the same for every match.
function replacementParts(replacement, match) {
  const parts = []
  let literalStart = 0
  let scan = 0
  const lastNamedClose = replacement.lastIndexOf('>')
  const captureCount = match.length - 1
  while ((scan = replacement.indexOf('$', scan)) !== -1) {
    const start = scan++
    const next = replacement[scan]
    let part
    if (next === '$') part = { literal: '$' }
    else if (next === '&' || next === '`' || next === "'") part = { token: next }
    else if (next === '<' && match.groups !== undefined && scan < lastNamedClose) {
      const close = replacement.indexOf('>', scan + 1)
      part = { name: replacement.slice(scan + 1, close) }
      scan = close
    } else if (next >= '0' && next <= '9') {
      let capture = Number(next)
      const second = replacement[scan + 1]
      if (second >= '0' && second <= '9') {
        const pair = capture * 10 + Number(second)
        if (pair > 0 && pair <= captureCount) {
          capture = pair
          scan++
        }
      }
      if (capture > 0 && capture <= captureCount) part = { capture }
    }
    if (!part) continue
    if (literalStart < start) parts.push({ literal: replacement.slice(literalStart, start) })
    parts.push(part)
    literalStart = ++scan
  }
  if (literalStart < replacement.length) parts.push({ literal: replacement.slice(literalStart) })
  return parts
}

function replaceBounded(regex, text, replacement) {
  const chunks = []
  let size = 0
  let cursor = 0
  let parts
  const capped = { replacedText: '', replacementCapped: true }

  function append(value) {
    size += value.length
    if (size > regexLimits.replaceChars) return false
    if (value.length > 0) chunks.push(value)
    return true
  }

  for (const match of findMatches(regex, text)) {
    parts ??= replacementParts(replacement, match)
    if (!append(text.slice(cursor, match.index))) return capped
    cursor = match.index + match[0].length
    for (const part of parts) {
      let value
      if (part.literal !== undefined) value = part.literal
      else if (part.capture !== undefined) value = match[part.capture] ?? ''
      else if (part.name !== undefined) value = match.groups[part.name] ?? ''
      else if (part.token === '&') value = match[0]
      else if (part.token === '`') value = text.slice(0, match.index)
      else value = text.slice(cursor)
      if (!append(value)) return capped
    }
  }
  if (!append(text.slice(cursor))) return capped
  return { replacedText: chunks.join(''), replacementCapped: false }
}

function splitBounded(regex, text, splitLimit) {
  // As in RegExp.prototype[Symbol.split], search with a sticky regex and include separator captures.
  const limit = splitLimit > 0 ? splitLimit >>> 0 : Infinity
  const splitResults = []
  let size = 0
  let splitCapped = false
  let end = 0
  let index = 0

  function append(value) {
    size += value?.length ?? 0
    if (splitResults.length === regexLimits.splitItems || size > regexLimits.splitChars) {
      splitCapped = true
      return false
    }
    splitResults.push(value)
    return splitResults.length < limit
  }

  if (limit !== 0) {
    scan: while (index < text.length) {
      regex.lastIndex = index
      const match = regex.exec(text)
      if (!match || regex.lastIndex === end) {
        index = advanceIndex(text, index, regex.unicode)
        continue
      }
      if (!append(text.slice(end, index))) break
      end = index = regex.lastIndex
      for (let i = 1; i < match.length; i++) {
        if (!append(match[i])) break scan
      }
    }
    if (!splitCapped && splitResults.length < limit) append(text.slice(end))
  }
  return { splitResults, splitCapped }
}

function run({ pattern, flags, text, replacement, splitLimit }) {
  const analysis = {
    length: pattern.length,
    groups: (pattern.match(/\(/g) || []).length,
    quantifiers: (pattern.match(/[*+?{}]/g) || []).length,
    charClasses: (pattern.match(/\[.*?\]/g) || []).length
  }
  const regex = new RegExp(pattern, flags)
  if (!text) {
    return {
      analysis, matches: [], matched: false, matchesCapped: false,
      replacedText: '', replacementCapped: false, splitResults: [], splitCapped: false
    }
  }

  const indexed = new RegExp(regex.source, `${flags}d`)
  const separator = new RegExp(regex.source, flags.replace(/[gy]/g, '') + 'y')
  return {
    analysis,
    ...collectMatches(indexed, text),
    ...replaceBounded(regex, text, replacement),
    ...splitBounded(separator, text, splitLimit)
  }
}

// A dedicated worker handles one snapshot; its instance is the request identity.
self.onmessage = ({ data }) => {
  try {
    const error = regexInputError(data)
    self.postMessage(error ? { error } : { result: run(data) })
  } catch (error) {
    self.postMessage({ error: error.message })
  }
}
