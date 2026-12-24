import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8')
const html = read('index.html')
const scripts = readdirSync(new URL('..', import.meta.url)).filter((name) => name.endsWith('.js'))

test('the page allows only its own files and no connections', () => {
  assert.ok(html.includes(`content="default-src 'none'; script-src 'self'; style-src 'self'; img-src blob: data:; connect-src 'none'; base-uri 'none'; form-action 'none'"`))
  assert.doesNotMatch(html, /\sstyle=|<style|\son[a-z]+=|https?:\/\/|(?:src|href)="\//)
})

test('nothing can store or send a file, or read it as markup', () => {
  assert.ok(scripts.includes('app.js'))
  for (const name of scripts) assert.doesNotMatch(read(name), /localStorage|sessionStorage|indexedDB|cookie|fetch\(|XMLHttpRequest|WebSocket|sendBeacon|console\.|innerHTML|outerHTML|insertAdjacentHTML|\beval\(/, name)
})

test('every object address that is made is also released', () => {
  const app = read('app.js')
  assert.equal((app.match(/createObjectURL/g) ?? []).length, (app.match(/revokeObjectURL/g) ?? []).length)
})

test('every id the script asks for is in the page', () => {
  const asked = [...read('app.js').matchAll(/byId\('([\w-]+)'\)/g)].map((found) => found[1])
  assert.ok(asked.length > 3)
  for (const id of asked) assert.ok(html.includes(`id="${id}"`), id)
})

test('the picture is chosen with an ordinary file input', () => {
  const [input] = html.match(/<input type="file"[^>]*>/g)
  assert.ok(input.includes('accept="image/*"'))
  assert.doesNotMatch(input, /hidden|disabled|tabindex/)
})

test('dark scheme, visible focus and reduced motion are styled', () => {
  const css = read('style.css')
  assert.match(css, /prefers-color-scheme: dark/)
  assert.match(css, /:focus-visible/)
  assert.match(css, /prefers-reduced-motion/)
  assert.doesNotMatch(css, /https?:|@import|text-transform: uppercase/)
})

test('the readme starts as agreed', () => {
  const [title, gap, line] = read('README.md').split(/\r?\n/)
  assert.match(title, /^# \S/)
  assert.equal(gap, '')
  assert.match(line, /\.$/)
  assert.deepEqual(read('README.md').match(/https:\/\/\S*/gi), ['https://bypasshubpremium.github.io/fit-under/'])
  assert.doesNotMatch(read('README.md'), /C:\\/i)
})
