// Two docs pages used to claim one URL: the backstruct CLI page redirected
// /shell-cli/ to /cli/ while the shell's own CLI page wanted /shell-cli/. The
// shell took it back, so this file asserts the split rather than the redirect.
const { test } = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')

const DOCS = path.join(__dirname, '..', 'docs')
const page = fs.readFileSync(path.join(DOCS, 'cli.md'), 'utf8')

test('the backstruct CLI page is served at /cli/', () => {
  assert.match(page, /^permalink: cli\/$/m)
})

test('the shell CLI page owns /shell-cli/, and nothing else claims it', () => {
  const shell = fs.readFileSync(path.join(DOCS, 'shell-cli.md'), 'utf8')
  assert.match(shell, /^permalink: shell-cli\/$/m)
  for (const f of fs.readdirSync(DOCS).filter((f) => f.endsWith('.md'))) {
    assert.doesNotMatch(fs.readFileSync(path.join(DOCS, f), 'utf8'), /^redirect_from:.*shell-cli/m, `${f} still redirects shell-cli`)
  }
})

test('the rename is recorded as a tombstone, not as a live entry', () => {
  const reg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'back.json'), 'utf8'))
  assert.equal(reg.entries.some((e) => e.id === 'cli-page-rename'), false)
  assert.equal(reg.tombstones.some((t) => t.id === 'cli-page-rename'), true)
})

// `back/index.md` and `docs/back.md` say "do not edit: generated". Nothing
// regenerated them on the way to CI, so a retire could land with the published
// /back page still advertising the entry as carried. This is that check.
test('the generated /back surfaces match the registry', () => {
  const os = require('node:os')
  const { spawnSync } = require('node:child_process')
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-page-'))
  try {
    fs.copyFileSync(path.join(__dirname, '..', 'back.json'), path.join(root, 'back.json'))
    const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'bin', 'backstruct.mjs'), 'page', '--root', root, '--md', 'docs/back.md'], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    const fresh = fs.readFileSync(path.join(root, 'docs', 'back.md'), 'utf8')
    const committed = fs.readFileSync(path.join(DOCS, 'back.md'), 'utf8')
    assert.equal(committed, fresh, 'docs/back.md is stale - run `npm run page`')
    const body = fresh.replace(/^---\n[\s\S]*?\n---\n\n?/, '')
    assert.equal(fs.readFileSync(path.join(__dirname, '..', 'back', 'index.md'), 'utf8'), body, 'back/index.md is stale - run `npm run page`')
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('the page carries the sentence behind the row, not only the row', () => {
  const os = require('node:os')
  const { spawnSync } = require('node:child_process')
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-page-why-'))
  try {
    fs.copyFileSync(path.join(__dirname, '..', 'back.json'), path.join(root, 'back.json'))
    const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'bin', 'backstruct.mjs'), 'page', '--root', root, '--html', 'out.html'], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    const md = fs.readFileSync(path.join(root, 'back', 'index.md'), 'utf8')
    assert.match(md, /^\| id \| kind \| what \| replace \| until \| why \|$/m)
    assert.match(md, /^\| id \| kind \| what \| replace \| died \| decision \|$/m)
    assert.match(md, /the shell took \/shell-cli\/ back/, 'the tombstone row carries its decision')
    const html = fs.readFileSync(path.join(root, 'out.html'), 'utf8')
    assert.match(html, /<th>why<\/th>/)
    assert.match(html, /<th>decision<\/th>/)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('every font and asset a stylesheet loads by absolute path exists in web/public', () => {
  // coreforge 1.10.4 shipped a `@font-face` for a face it puts in
  // web/public/fonts - a directory the shell classifies as the site's, so
  // `update` never writes it. The landing asked for /fonts/inter-var-latin.woff2
  // and the browser fell back to DejaVu without a word; nothing compared the url
  // in the sheet to the files the build copies.
  const root = path.join(__dirname, '..')
  const sheets = ['web/src/styles.css', 'web/src/content.css', 'web/src/themes/default.css', 'web/src/pages.css']
  const missing = []
  for (const rel of sheets) {
    const css = fs.readFileSync(path.join(root, rel), 'utf8')
    for (const m of css.matchAll(/url\(\s*["']?(\/[^"')]+)["']?\s*\)/g)) {
      const file = path.join(root, 'web', 'public', m[1])
      if (!fs.existsSync(file)) missing.push(`${rel}: ${m[1]}`)
    }
  }
  assert.deepEqual(missing, [], `stylesheets load files the build does not copy: ${missing.join(', ')}`)
})

// The frontmatter is YAML, and a plain scalar cannot carry ": ": a project named
// `a: b` wrote `title: /back - what a: b still carries...`, which no YAML parser
// reads, from a `page` that exited 0. Quoting every value is what makes a name a
// name - and the fields stay on one line each.
test('a project name that is not a plain YAML scalar still writes a page that parses', () => {
  const os = require('node:os')
  const { spawnSync } = require('node:child_process')
  for (const project of ['a: b', 'a #b', 'a "b" c', '- a', '[a]', '*a']) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-page-yaml-'))
    try {
      const reg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'back.json'), 'utf8'))
      reg.project = project
      fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify(reg, null, 2))
      const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'bin', 'backstruct.mjs'), 'page', '--root', root, '--md', 'docs/back.md'], { encoding: 'utf8' })
      assert.equal(r.status, 0, r.stderr)
      const md = fs.readFileSync(path.join(root, 'docs', 'back.md'), 'utf8')
      const front = md.split('---\n')[1]
      const lines = front.trimEnd().split('\n')
      assert.equal(lines.length, 5, `${JSON.stringify(project)} rewrote the frontmatter: ${front}`)
      const title = lines.find((l) => l.startsWith('title: '))
      assert.ok(title, 'the page has no title')
      const quoted = title.slice('title: '.length)
      assert.equal(quoted[0], '"', `${JSON.stringify(project)} is not a quoted scalar: ${title}`)
      assert.equal(JSON.parse(quoted), `/back - what ${project} still carries, and what it has retired`)
    } finally {
      fs.rmSync(root, { recursive: true, force: true })
    }
  }
})
