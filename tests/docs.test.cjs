// The docs page moved, and the old permalink still resolves to the new one.
// This file is the proof for the `cli-page-rename` registry entry: a rename
// that stops serving the old name fails here before it fails a reader.
const { test } = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')

const DOCS = path.join(__dirname, '..', 'docs')
const page = fs.readFileSync(path.join(DOCS, 'cli.md'), 'utf8')

test('the CLI page is served at /cli/', () => {
  assert.match(page, /^permalink: cli\/$/m)
})

test('the old /shell-cli/ permalink still resolves to the new page', () => {
  assert.equal(fs.existsSync(path.join(DOCS, 'shell-cli.md')), false)
  assert.match(page, /^redirect_from: shell-cli\/$/m)
})

test('the page carries the registry annotation for its own rename', () => {
  assert.match(page, /BACKSTRUCT: cli-page-rename/)
})
