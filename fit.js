/** Bytes in one KB or MB. The smaller meaning, so a result also passes a site that counts 1,024. */
export const unitBytes = Object.freeze({ KB: 1000, MB: 1000000 })

/** Lowest and highest JPEG quality that is tried, in percent. */
export const qualityRange = Object.freeze({ low: 50, high: 95 })

/**
 * Turns what was typed into a byte limit.
 * @param {string} text
 * @param {'KB' | 'MB'} unit
 * @returns {{ bytes: number } | { error: string }}
 */
export function parseLimit(text, unit) {
  const typed = text.trim()
  if (/^\d{1,3}[.,]\d{3}$/.test(typed)) return { error: 'Write the number without a thousands separator, for example 1500 or 1,5.' }
  const number = typed.length <= 12 && /^(\d+([.,]\d*)?|[.,]\d+)$/.test(typed)
  const bytes = number ? Math.floor(Number(typed.replace(',', '.')) * unitBytes[unit]) : 0
  return bytes > 0 ? { bytes } : { error: 'Type the limit as a number above zero, for example 200 or 1,5.' }
}

/**
 * The size of a picture whose longer side is cut down to `longSide`.
 * @param {number} width
 * @param {number} height
 * @param {number} longSide
 * @returns {{ width: number, height: number }}
 */
export function sizeAt(width, height, longSide) {
  const ratio = longSide / Math.max(width, height)
  return { width: Math.max(1, Math.round(width * ratio)), height: Math.max(1, Math.round(height * ratio)) }
}

async function largestFitting(low, high, attempt, limit) {
  let from = low
  let to = high
  let best = null
  while (from <= to) {
    const middle = Math.floor((from + to) / 2)
    const result = await attempt(middle)
    if (result.blob.size < limit) {
      best = result
      from = middle + 1
    } else to = middle - 1
  }
  return best
}

/**
 * Finds the best JPEG smaller than the limit: quality is lowered first, the picture is shrunk only if that is not enough.
 * @param {object} job
 * @param {number} job.width
 * @param {number} job.height
 * @param {number} job.limit bytes the result must stay under
 * @param {(width: number, height: number, quality: number) => Promise<{ size: number }>} job.encode
 * @returns {Promise<{ blob: { size: number }, width: number, height: number, quality: number } | null>}
 */
export async function fitUnder({ width, height, limit, encode }) {
  const longest = Math.max(width, height)
  const attempt = async (longSide, quality) => {
    const size = sizeAt(width, height, longSide)
    return { blob: await encode(size.width, size.height, quality / 100), ...size, quality }
  }
  const top = await attempt(longest, qualityRange.high)
  if (top.blob.size < limit) return top
  let side = longest
  let floor = await attempt(longest, qualityRange.low)
  if (floor.blob.size >= limit) {
    floor = await largestFitting(1, longest - 1, (candidate) => attempt(candidate, qualityRange.low), limit)
    if (!floor) return null
    side = Math.max(floor.width, floor.height)
  }
  const better = await largestFitting(qualityRange.low + 1, qualityRange.high - 1, (quality) => attempt(side, quality), limit)
  return better ?? floor
}

/**
 * A file size in words, rounded down.
 * @param {number} bytes
 * @returns {string}
 */
export function formatSize(bytes) {
  if (bytes < 1000) return `${bytes} bytes`
  if (bytes < 1000000) return `${(Math.floor(bytes / 100) / 10).toFixed(1)} KB`
  return `${(Math.floor(bytes / 10000) / 100).toFixed(2)} MB`
}

/**
 * @param {string} name name of the chosen file
 * @returns {string} name for the smaller copy
 */
export function outputName(name) {
  const dot = name.lastIndexOf('.')
  const base = dot === -1 ? name : name.slice(0, dot)
  return `${base || 'photo'}-small.jpg`
}
