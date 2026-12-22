// The docs are part of the contract: a verb nobody documented and a finding
// nobody can look up are both a claim the tool makes without a page behind it.
// These cases read the shipped files, so they fail on the commit that adds a
// verb or a code, not on the release that ships it undocumented.

const test = require('node:test')
const assert = require('node:assert')
const { readFileSync, readdirSync, statSync } = require('node:fs')
const { join, dirname } = require('node:path')
const { execFileSync } = require('node:child_process')

const ROOT = join(dirname(__filename), '..')
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8')

const help = execFileSync(process.execPath, [join(ROOT, 'bin', 'backstruct.mjs'), '--help'], { encoding: 'utf8' })

/** Every verb the help advertises, in the order it lists them. */
const verbs = [...help.matchAll(/^ {2}([a-z]+)(?: <[^>]+>)? {2,}\S/gm)].map((m) => m[1])

const docs = readdirSync(join(ROOT, 'docs'))
  .filter((f) => f.endsWith('.md'))
  .map((f) => ({ file: `docs/${f}`, text: read(`docs/${f}`) }))
const prose = docs.map((d) => d.text).join('\n')

/** Every finding code the tool can emit. */
const source = read('bin/backstruct.mjs')
const codes = [...new Set([...source.matchAll(/add\('([a-z-]+)'/g)].map((m) => m[1]))].sort()

test('every verb in the help has a line in the docs', () => {
  assert.ok(verbs.length >= 8, `the help listed ${verbs.length} verbs - the parser read nothing`)
  const missing = verbs.filter((v) => !new RegExp(`backstruct ${v}\\b|\`${v}\``).test(prose))
  assert.deepEqual(missing, [], `undocumented verbs: ${missing.join(', ')}`)
})

test('every finding code is documented, and the gates page names the whole set', () => {
  assert.ok(codes.length >= 14, `the parser found ${codes.length} codes`)
  const missing = codes.filter((c) => !prose.includes(c))
  assert.deepEqual(missing, [], `undocumented codes: ${missing.join(', ')}`)
  const gates = read('docs/gates.md')
  const absent = codes.filter((c) => !gates.includes(c))
  assert.deepEqual(absent, [], `codes the gates page does not name: ${absent.join(', ')}`)
})

test('every command the docs show is one the CLI parses', () => {
  // The docs carry commands as the reader will type them, and nothing ran them:
  // a typo'd flag and a bundle written into the tool's own cache both shipped.
  const known = new Set([...help.matchAll(/^ {2}(--[a-z-]+|-[a-z])\b/gm)].map((m) => m[1]))
  assert.ok(known.size >= 10, `the help listed ${known.size} flags - the parser read nothing`)
  const writes = new Set(['--evidence', '--md', '--html'])
  const problems = []
  for (const { file, text } of docs) {
    text.split('\n').forEach((line, i) => {
      const m = /^\s*(?:npx )?backstruct ([a-z]+)(\s.*)?$/.exec(line)
      if (!m || !verbs.includes(m[1])) return
      const words = (m[2] ?? '').replace(/\s+#.*$/, '').match(/"[^"]*"|\S+/g) ?? []
      for (let j = 0; j < words.length; j++) {
        const w = words[j]
        if (w === '--') break
        if (!w.startsWith('--')) continue
        const name = w.split('=')[0]
        if (!known.has(name)) problems.push(`${file}:${i + 1}: ${name} is not a flag the CLI knows`)
        const value = (w.includes('=') ? w.slice(w.indexOf('=') + 1) : words[j + 1] ?? '').replace(/"/g, '')
        if (writes.has(name) && value.startsWith('.backstruct')) problems.push(`${file}:${i + 1}: ${name} ${value} points a write at the tool's own cache`)
      }
    })
  }
  assert.deepEqual(problems, [])
})

test('every docs page is reachable from the nav', () => {
  const nav = read('docs/_data/nav.yml')
  const orphans = docs
    .map((d) => d.file.split('/').pop().replace(/\.md$/, ''))
    .filter((slug) => slug !== 'index' && !new RegExp(`url: /${slug}/`).test(nav))
  assert.deepEqual(orphans, [], `pages no nav entry reaches: ${orphans.join(', ')}`)
})

test('every page the nav lists exists', () => {
  const nav = read('docs/_data/nav.yml')
  const listed = [...nav.matchAll(/url: \/([a-z-]+)\//g)].map((m) => m[1])
  assert.ok(listed.length >= 16, `the nav listed ${listed.length} pages`)
  // A nav entry is a page (`docs/cli.md`) or a collection (`docs/discussions/`,
  // one file per post).
  const isDir = (slug) => { try { return statSync(join(ROOT, 'docs', slug)).isDirectory() } catch { return false } }
  const missing = listed.filter((slug) => !docs.some((d) => d.file === `docs/${slug}.md`) && !isDir(slug))
  assert.deepEqual(missing, [], `nav entries with no page: ${missing.join(', ')}`)
})

test('the web landing names every verb it can be asked about', () => {
  const home = read('web/src/pages/Home.jsx')
  const missing = verbs.filter((v) => !new RegExp(`\\['${v}'|\\b${v}\\b`).test(home))
  assert.deepEqual(missing, [], `verbs the landing never mentions: ${missing.join(', ')}`)
})
