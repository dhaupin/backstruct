// The landing's shared-content renderer: the subset must survive the docs projection.
const { test } = require('node:test')
const assert = require('node:assert')

const load = () => import('../web/src/components/markdown.js')

test('a table renders as a table, with its cells inlined', async () => {
  const { renderMarkdown } = await load()
  const html = renderMarkdown('| field | meaning |\n| --- | --- |\n| `id` | the key |\n| kind | one of seven |\n')
  assert.match(html, /<table>/)
  assert.match(html, /<th>field<\/th>/)
  assert.match(html, /<td><code>id<\/code><\/td><td>the key<\/td>/)
  assert.match(html, /<td>kind<\/td>/)
})

test('a table ends where the pipes stop, and the prose after it still renders', async () => {
  const { renderMarkdown } = await load()
  const html = renderMarkdown('| a | b |\n| --- | --- |\n| 1 | 2 |\n\nafter the table\n')
  assert.match(html, /<\/table><\/div>\n<p>after the table<\/p>/)
})

test('a pipe in prose is not a table', async () => {
  const { renderMarkdown } = await load()
  assert.equal(renderMarkdown('a | b\n'), '<p>a | b</p>')
})

// The docs are rendered by kramdown, not by the renderer above, and a table it
// reads without a header row is a table nobody meant: a paragraph in the middle
// of a flag table turns every row after it into a second table whose first data
// row becomes the header. Nothing in the gate set looks at markdown structure.
test('every table in the docs has a header row, so no paragraph splits one', () => {
  const fs = require('node:fs')
  const path = require('node:path')
  const dir = path.join(__dirname, '..', 'docs')
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md'))
  const broken = []
  for (const f of files) {
    const lines = fs.readFileSync(path.join(dir, f), 'utf8').split('\n')
    let block = []
    const flush = () => {
      if (block.length >= 2 && !/^\|[\s:|-]+\|$/.test(block[1].text)) broken.push(`${f}:${block[0].n}`)
      block = []
    }
    lines.forEach((text, i) => {
      if (text.trimStart().startsWith('|')) block.push({ text: text.trim(), n: i + 1 })
      else flush()
    })
    flush()
  }
  assert.deepEqual(broken, [], `a table with no header row: ${broken.join(', ')}`)
})

// The gate set is a contract in three places: the code that emits the ids, the
// SPEC table a reader implements against, and the gates page. A gate added in
// one and not the others is how a surface claims more than the code does.
test('the gate ids in the SPEC and the gates page are the ids the code emits', () => {
  const fs = require('node:fs')
  const path = require('node:path')
  const root = path.join(__dirname, '..')
  const ids = (text, prefix) => [...new Set([...text.matchAll(new RegExp(`^\\| \`(${prefix}-[a-z-]+)\``, 'gm'))].map((m) => m[1]))].sort()
  const emitted = (prefix) => {
    const src = fs.readFileSync(path.join(root, 'bin', 'backstruct.mjs'), 'utf8')
    return [...new Set([...src.matchAll(new RegExp(`add\\('(${prefix}-[a-z-]+)'`, 'g'))].map((m) => m[1]))].sort()
  }
  const spec = fs.readFileSync(path.join(root, 'SPEC.md'), 'utf8')
  const section = spec.slice(spec.indexOf('## 6. Gates'), spec.indexOf('## 7.'))
  const gates = fs.readFileSync(path.join(root, 'docs', 'gates.md'), 'utf8')
  assert.deepEqual(ids(section, 'back'), emitted('back'), 'SPEC section 6')
  assert.deepEqual(ids(gates, 'back'), emitted('back'), 'docs/gates.md registry table')
  assert.deepEqual(ids(gates, 'drift'), emitted('drift'), 'docs/gates.md drift table')
  assert.deepEqual(ids(gates, 'release'), emitted('release'), 'docs/gates.md release table')
})

// The adoption path is a copy-paste path: an example that does not pass the
// gate it is shown next to teaches the reader a finding instead of a registry.
test('a kind example in the docs carries the field its kind requires', () => {
  const fs = require('node:fs')
  const path = require('node:path')
  const root = path.join(__dirname, '..')
  const files = [
    ...fs.readdirSync(path.join(root, 'docs')).filter((f) => f.endsWith('.md')).map((f) => path.join(root, 'docs', f)),
    ...fs.readdirSync(path.join(root, 'web', 'src', 'shared')).filter((f) => f.endsWith('.md')).map((f) => path.join(root, 'web', 'src', 'shared', f)),
  ]
  const needs = { surface: ['deprecatedIn'], key: ['migration'], alias: ['resolves'], shim: ['code'], data: ['from', 'to'], rename: ['replace'], artifact: ['proof'] }
  const missing = []
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8')
    for (const block of text.matchAll(/```json\n([\s\S]*?)```/g)) {
      let obj
      try { obj = JSON.parse(block[1]) } catch { continue }
      const records = Array.isArray(obj?.entries) ? obj.entries : [obj]
      for (const r of records) {
        if (!r || typeof r !== 'object' || Array.isArray(r) || !r.kind) continue
        if (r.died) continue
        for (const field of needs[r.kind] ?? []) {
          if (r[field] === undefined) missing.push(`${path.basename(file)}: ${r.kind} ${r.id ?? '(no id)'} has no ${field}`)
        }
      }
    }
  }
  assert.deepEqual(missing, [])
})

// The flag table is the CLI's contract with a reader, and `--help` is the copy
// they meet first: a flag in one and not the other is a documented flag the
// tool does not offer, or an offered one nobody can look up.
test('the flag table and the help text name the same flags', () => {
  const fs = require('node:fs')
  const path = require('node:path')
  const { spawnSync } = require('node:child_process')
  const root = path.join(__dirname, '..')
  const help = spawnSync(process.execPath, [path.join(root, 'bin', 'backstruct.mjs'), '--help'], { encoding: 'utf8' })
  assert.equal(help.status, 0, help.stderr)
  const fromHelp = [...new Set([...help.stdout.matchAll(/^ {2}(--[a-z-]+)/gm)].map((m) => m[1]))].sort()
  const fromDoc = [...new Set([...fs.readFileSync(path.join(root, 'docs', 'cli.md'), 'utf8').matchAll(/^\| `(--[a-z-]+)/gm)].map((m) => m[1]))].sort()
  assert.deepEqual(fromHelp, fromDoc)
})
