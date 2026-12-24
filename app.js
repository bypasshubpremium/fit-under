import { fitUnder, formatSize, outputName, parseLimit } from './fit.js'

const byId = (id) => document.getElementById(id)
const canvas = document.createElement('canvas')

let chosen = null
let latest = 0
let addresses = []

function say(text, bad = false) {
  byId('status').textContent = text
  byId('status').classList.toggle('bad', bad)
}

function addressOf(blob) {
  const address = URL.createObjectURL(blob)
  addresses = [...addresses, address]
  return address
}

function clearResult() {
  for (const address of addresses) URL.revokeObjectURL(address)
  addresses = []
  for (const id of ['after-row', 'save', 'keep', 'preview']) byId(id).hidden = true
  byId('preview').removeAttribute('src')
}

function offer(id, blob, name) {
  const link = byId(id)
  link.href = addressOf(blob)
  link.download = name
  link.hidden = false
}

const sizeText = (bytes) => `${formatSize(bytes)} (${bytes.toLocaleString('en-US')} bytes)`

function jpegFrom(bitmap, width, height, quality) {
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, width, height)
  context.imageSmoothingQuality = 'high'
  context.drawImage(bitmap, 0, 0, width, height)
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No JPEG.'))), 'image/jpeg', quality))
}

function showResult(best, label, already) {
  const { file, bitmap } = chosen
  offer('save', best.blob, outputName(file.name))
  byId('preview').src = byId('save').href
  byId('preview').hidden = false
  byId('after-size').textContent = sizeText(best.blob.size)
  byId('after-pixels').textContent = `${best.width} × ${best.height}`
  byId('after-row').hidden = false
  const shrunk = best.width < bitmap.width || best.height < bitmap.height
  const first = already ? `Your file is already under ${label}, so you can keep it. There is also a JPEG` : `Done: a JPEG`
  say(`${first} of ${formatSize(best.blob.size)} at quality ${best.quality}, ${shrunk ? 'made smaller in pixels to fit' : 'with every pixel kept'}.`)
}

async function run() {
  const turn = ++latest
  if (!chosen) return
  clearResult()
  const typed = byId('limit').value.trim()
  const unit = byId('unit').value
  const limit = parseLimit(typed, unit)
  if (limit.error) return say(limit.error, true)
  const { file, bitmap } = chosen
  const label = `${typed} ${unit}`
  const already = file.size < limit.bytes
  if (already) offer('keep', file, file.name)
  if (already && file.type === 'image/jpeg') return say(`Your photo is already under ${label}. Use it as it is.`)
  say('Working…')
  const encode = (width, height, quality) => {
    if (turn !== latest) throw new Error('A newer run has started.')
    return jpegFrom(bitmap, width, height, quality)
  }
  try {
    const best = await fitUnder({ width: bitmap.width, height: bitmap.height, limit: limit.bytes, encode })
    if (turn !== latest) return
    if (!best) return say(`No JPEG can be under ${label}. Type a larger limit.`, true)
    showResult(best, label, already)
  } catch {
    if (turn === latest) say('The browser could not make a JPEG from this picture. It may be too large, so try a smaller copy.', true)
  }
}

async function pick(file) {
  if (!file) return
  const turn = ++latest
  say('Opening the picture…')
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null)
  if (turn !== latest) return bitmap?.close()
  clearResult()
  chosen?.bitmap.close()
  chosen = bitmap && { file, bitmap }
  byId('result').hidden = !chosen
  if (!chosen) return say('This browser cannot open that file. Save it as JPG or PNG and try again.', true)
  byId('before-size').textContent = sizeText(file.size)
  byId('before-pixels').textContent = `${bitmap.width} × ${bitmap.height}`
  await run()
}

byId('file').addEventListener('change', (event) => pick(event.target.files[0]))
byId('limit').addEventListener('change', run)
byId('unit').addEventListener('change', run)
byId('form').addEventListener('submit', (event) => {
  event.preventDefault()
  run()
})

document.addEventListener('dragover', (event) => {
  event.preventDefault()
  byId('frame').classList.add('over')
})
document.addEventListener('dragleave', (event) => {
  if (!event.relatedTarget) byId('frame').classList.remove('over')
})
document.addEventListener('drop', (event) => {
  event.preventDefault()
  byId('frame').classList.remove('over')
  pick(event.dataTransfer.files[0])
})
