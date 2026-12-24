import test from 'node:test'
import assert from 'node:assert/strict'
import { fitUnder, formatSize, outputName, parseLimit, sizeAt } from '../fit.js'

function fakeEncoder(sizeOf) {
  const calls = []
  const encode = async (width, height, quality) => {
    const blob = { size: Math.round(sizeOf(width, height, quality)) }
    calls.push({ width, height, quality, blob })
    return blob
  }
  return { calls, encode }
}

test('KB and MB are counted as 1,000 and 1,000,000 bytes', () => {
  assert.deepEqual(parseLimit('200', 'KB'), { bytes: 200000 })
  assert.deepEqual(parseLimit('2', 'MB'), { bytes: 2000000 })
})

test('a comma or a point works as the decimal sign', () => {
  for (const text of ['1,5', ' 1.5 ', '1,50']) assert.deepEqual(parseLimit(text, 'MB'), { bytes: 1500000 }, text)
  assert.deepEqual(parseLimit(',5', 'MB'), { bytes: 500000 })
  assert.deepEqual(parseLimit('0,25', 'MB'), { bytes: 250000 })
  assert.deepEqual(parseLimit('1000', 'KB'), { bytes: 1000000 })
})

test('nothing, zero, negative numbers and words are refused with a sentence', () => {
  for (const text of ['', '   ', '0', '0,0', '-5', 'abc', '200 KB', '1e3', 'iki yüz', '１００', '1,2,3', '.', '9'.repeat(100000)]) {
    const result = parseLimit(text, 'KB')
    assert.ok(result.error?.endsWith('.'), text.slice(0, 20))
    assert.equal(result.bytes, undefined, text.slice(0, 20))
  }
})

test('a thousands separator is refused because it can be read two ways', () => {
  for (const text of ['1.000', '1,500', '12.000']) assert.match(parseLimit(text, 'KB').error, /thousands/, text)
})

test('a smaller size keeps the shape and never drops below one pixel', () => {
  assert.deepEqual(sizeAt(4000, 3000, 2000), { width: 2000, height: 1500 })
  assert.deepEqual(sizeAt(3000, 4000, 1000), { width: 750, height: 1000 })
  assert.deepEqual(sizeAt(10000, 2, 100), { width: 100, height: 1 })
  assert.deepEqual(sizeAt(5, 5, 5), { width: 5, height: 5 })
})

test('the full picture at the top quality is used when it fits', async () => {
  const { calls, encode } = fakeEncoder((width, height, quality) => width * height * quality + 500)
  const result = await fitUnder({ width: 1000, height: 1000, limit: 2000000, encode })
  assert.deepEqual([result.width, result.height, result.quality, result.blob.size], [1000, 1000, 95, 950500])
  assert.equal(calls.length, 1)
})

test('quality is lowered before the picture is made smaller', async () => {
  const { encode } = fakeEncoder((width, height, quality) => width * height * quality + 500)
  const result = await fitUnder({ width: 1000, height: 1000, limit: 700000, encode })
  assert.deepEqual([result.width, result.height, result.quality, result.blob.size], [1000, 1000, 69, 690500])
})

test('a result equal to the limit is not under it', async () => {
  const { encode } = fakeEncoder((width, height, quality) => width * height * quality)
  const result = await fitUnder({ width: 1000, height: 1000, limit: 690000, encode })
  assert.equal(result.quality, 68)
})

test('the picture shrinks only when the lowest quality is still too big', async () => {
  const { encode } = fakeEncoder((width, height, quality) => width * height * quality + 500)
  const result = await fitUnder({ width: 1000, height: 1000, limit: 100000, encode })
  assert.deepEqual([result.width, result.height, result.quality, result.blob.size], [446, 446, 50, 99958])
})

test('after shrinking, the room that is left goes back into quality', async () => {
  const { encode } = fakeEncoder((width, height, quality) => width * height * quality * 10000)
  const result = await fitUnder({ width: 4, height: 4, limit: 50000, encode })
  assert.deepEqual([result.width, result.height, result.quality, result.blob.size], [3, 3, 55, 49500])
})

test('when even one pixel is too big there is no result', async () => {
  const { encode } = fakeEncoder(() => 600)
  assert.equal(await fitUnder({ width: 800, height: 600, limit: 500, encode }), null)
})

test('the result is the very file that was measured', async () => {
  const { calls, encode } = fakeEncoder((width, height, quality) => width * height * quality)
  const result = await fitUnder({ width: 900, height: 600, limit: 123456, encode })
  assert.ok(calls.some(({ blob }) => blob === result.blob))
  assert.ok(result.blob.size < 123456)
})

test('quality stays between 50 and 95 and a huge picture needs few tries', async () => {
  const { calls, encode } = fakeEncoder((width, height, quality) => (width * height * quality) / 8)
  const result = await fitUnder({ width: 100000, height: 80000, limit: 200000, encode })
  assert.ok(result.blob.size < 200000)
  assert.ok(calls.length < 30, `${calls.length}`)
  for (const { quality } of calls) assert.ok(quality >= 0.5 && quality <= 0.95, `${quality}`)
})

test('sizes are rounded down so a shown size never looks smaller than the limit allows', () => {
  assert.equal(formatSize(0), '0 bytes')
  assert.equal(formatSize(999), '999 bytes')
  assert.equal(formatSize(1000), '1.0 KB')
  assert.equal(formatSize(199999), '199.9 KB')
  assert.equal(formatSize(1000000), '1.00 MB')
  assert.equal(formatSize(2456789), '2.45 MB')
})

test('the new file keeps the name, in any language', () => {
  assert.equal(outputName('tatil fotoğrafı.PNG'), 'tatil fotoğrafı-small.jpg')
  assert.equal(outputName('a.b.heic'), 'a.b-small.jpg')
  assert.equal(outputName('noext'), 'noext-small.jpg')
  assert.equal(outputName('.png'), 'photo-small.jpg')
  assert.equal(outputName(''), 'photo-small.jpg')
})
