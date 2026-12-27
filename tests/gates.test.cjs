// A registry is a claim; the gates are the check; this file checks the check.
const { test } = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { createHash } = require('node:crypto')

const BIN = path.join(__dirname, '..', 'bin', 'backstruct.mjs')
const dirs = []
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-')); dirs.push(d); return d }
test.after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }) })

function repo(registry, files = {}) {
  const root = tmp()
  fs.writeFileSync(path.join(root, 'package.json'), '{"name":"t","version":"1.10.0"}\n')
  const base = { spec: 1, project: 't', untilScheme: 'semver', scan: [{ glob: 'lib/*.mjs', comment: '//' }], entries: [], tombstones: [] }
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify({ ...base, ...registry }, null, 2))
  for (const [rel, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true })
    fs.writeFileSync(path.join(root, rel), body)
  }
  return root
}
const run = (root, ...args) => spawnSync(process.execPath, [BIN, ...args, '--root', root, '--version', '1.10.0', '--json'], { encoding: 'utf8' })
const gates = (root) => JSON.parse(run(root, 'check').stdout)

const entry = (over = {}) => ({ id: 'legacy-thing', kind: 'surface', what: '--old', replace: '--new', since: '1.0.0', until: '2.0.0', deprecatedIn: '1.0.0', proof: 'lib/a.mjs', code: ['lib/a.mjs'], owner: '@x', why: 'the new flag replaced it', ...over })
// A refusal under --json is data on stdout, not prose on stderr.
const errorOf = (r) => JSON.parse(r.stdout).error.message
const tree = { 'lib/a.mjs': '// BACKSTRUCT: legacy-thing - old flag\nexport {}\n' }

test('clean registry passes', () => assert.deepEqual(gates(repo({ entries: [entry()] }, tree)), { ok: true, findings: [] }))
test('no until fails back-dates', () => assert.match(JSON.stringify(gates(repo({ entries: [entry({ until: undefined })] }, tree))), /back-dates.*no until/))
test('passed until without decision fails', () => assert.match(JSON.stringify(gates(repo({ entries: [entry({ until: '1.9.0' })] }, tree))), /until 1.9.0 passed/))
test('passed until WITH decision passes', () => assert.equal(gates(repo({ entries: [entry({ until: '1.9.0', decision: 'x#1' })] }, tree)).ok, true))
test('missing code path fails', () => assert.match(JSON.stringify(gates(repo({ entries: [entry({ code: ['lib/gone.mjs'] })] }, tree))), /does not exist/))
test('missing annotation fails', () => assert.match(JSON.stringify(gates(repo({ entries: [entry()] }, { 'lib/a.mjs': 'export {}\n' }))), /no BACKSTRUCT/))
test('annotation with no entry fails', () => assert.match(JSON.stringify(gates(repo({ entries: [] }, tree))), /has no entry/))
test('missing proof fails', () => assert.match(JSON.stringify(gates(repo({ entries: [entry({ proof: 'tests/gone.test.cjs' })] }, tree))), /not found/))
test('silent alias fails', () => assert.match(JSON.stringify(gates(repo({ entries: [entry({ kind: 'alias', what: 'old theme', resolves: true })] }, tree))), /back-silent-alias/))
test('replace that is retired fails', () => assert.match(JSON.stringify(gates(repo({ entries: [entry({ replace: '--gone' })], tombstones: [{ id: 'gone', kind: 'surface', what: '--gone', replace: '--new', died: '1.9.0' }] }, tree))), /back-target/))
test('tombstone with no died fails', () => assert.match(JSON.stringify(gates(repo({ tombstones: [{ id: 'dead', kind: 'surface', what: '--dead', replace: '--new' }] }))), /no died version/))
test('id both entry and tombstone fails', () => assert.match(JSON.stringify(gates(repo({ entries: [entry()], tombstones: [{ id: 'legacy-thing', kind: 'surface', what: '--old', replace: '--new', died: '1.9.0' }] }, tree))), /still an entry/))
test('retire refuses while the proof exists, then takes a decision', () => {
  const root = repo({ entries: [entry({ proof: 'lib/a.mjs' })] }, tree)
  const refused = run(root, 'retire', 'legacy-thing')
  assert.equal(refused.status, 1)
  assert.match(errorOf(refused), /still exists/)
  assert.equal(run(root, 'retire', 'legacy-thing', '--force', '--decision', 'x#2').status, 0)
  const after = JSON.parse(fs.readFileSync(path.join(root, 'back.json'), 'utf8'))
  assert.equal(after.entries.length, 0)
  assert.equal(after.tombstones[0].died, '1.10.0')
})
test('retire refuses a death before the entry was carried', () => {
  // `check` refuses a tombstone that died before its entry's `since`, so `retire`
  // wrote a ledger its own gate redded and printed "tombstone written".
  const root = repo({ entries: [entry({ proof: 'lib/missing.test.cjs', code: undefined, since: '1.2.0' })] }, { 'lib/a.mjs': 'export {}\n' })
  const before = spawnSync(process.execPath, [BIN, 'retire', 'legacy-thing', '--root', root, '--version', '1.0.0', '--by', '@y', '--json'], { encoding: 'utf8' })
  assert.equal(before.status, 1)
  assert.match(errorOf(before), /was carried from 1\.2\.0; dying at 1\.0\.0 is before it existed/)
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, 'back.json'), 'utf8')).entries.length, 1, 'the registry is unchanged')
  // A death after the birth, with the decision an early death needs, writes a ledger check accepts.
  const after = spawnSync(process.execPath, [BIN, 'retire', 'legacy-thing', '--root', root, '--version', '1.5.0', '--by', '@y', '--decision', 'x#3', '--json'], { encoding: 'utf8' })
  assert.equal(after.status, 0, after.stdout + after.stderr)
  const checked = spawnSync(process.execPath, [BIN, 'check', '--root', root, '--version', '1.5.0', '--json'], { encoding: 'utf8' })
  assert.equal(checked.status, 0, checked.stdout)
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, 'back.json'), 'utf8')).tombstones[0].died, '1.5.0')
})

test('page and retire answer in JSON like every other verb', () => {
  const root = repo({ entries: [entry({ proof: 'lib/missing.test.cjs' })] }, tree)
  const page = JSON.parse(run(root, 'page').stdout)
  assert.deepEqual(page.wrote, ['back/index.md'])
  assert.equal(page.entries, 1)
  const retired = JSON.parse(run(root, 'retire', 'legacy-thing', '--decision', 'x#1').stdout)
  assert.equal(retired.retired.id, 'legacy-thing')
  assert.equal(retired.retired.died, '1.10.0')
})

test('page writes markdown and html', () => {
  const root = repo({ entries: [entry()] }, tree)
  assert.equal(run(root, 'page', '--html', path.join(root, 'out.html')).status, 0)
  assert.match(fs.readFileSync(path.join(root, 'back', 'index.md'), 'utf8'), /legacy-thing/)
  assert.match(fs.readFileSync(path.join(root, 'out.html'), 'utf8'), /legacy-thing/)
})
test('an empty table still renders - a placeholder row of hyphens is a paragraph to kramdown', () => {
  const root = repo({ entries: [], tombstones: [] })
  run(root, 'page')
  const md = fs.readFileSync(path.join(root, 'back', 'index.md'), 'utf8')
  assert.equal(md.match(/\| none \| - \| - \| - \| - \|/g).length, 2)
})

test('a tombstone with a null replace fails - key presence is not a claim', () => {
  const root = repo({ tombstones: [{ id: 'dead', kind: 'surface', what: '--dead', replace: null, died: '1.9.0' }] })
  assert.match(JSON.stringify(gates(root)), /no replace/)
})
test('retire refuses an entry with no replace', () => {
  const root = repo({ entries: [entry({ replace: null })] }, tree)
  const r = run(root, 'retire', 'legacy-thing')
  assert.equal(r.status, 1)
  assert.match(errorOf(r), /no replace/)
})
test('a wrong call exits 2, a refusal the tree caused exits 1', () => {
  const root = repo({ entries: [entry()] }, tree)
  const noVersion = spawnSync(process.execPath, [BIN, 'retire', 'legacy-thing', '--root', root], { encoding: 'utf8' })
  assert.equal(noVersion.status, 2)
  assert.equal(run(root, 'retire', 'not-in-the-registry').status, 2)
  assert.equal(run(root, 'retire', 'legacy-thing').status, 1)
})

// An empty value is an unset variable in the caller's shell. `--root ""`
// resolved to the working directory and judged a tree nobody named.
test('an empty value is refused, not read as the default', () => {
  const root = repo({ entries: [entry()] }, tree)
  const spaced = spawnSync(process.execPath, [BIN, 'check', '--root', ''], { encoding: 'utf8' })
  assert.equal(spaced.status, 2)
  assert.match(spaced.stderr, /--root needs a value, and "" is not one/)
  const inline = spawnSync(process.execPath, [BIN, 'check', '--evidence='], { encoding: 'utf8' })
  assert.equal(inline.status, 2)
  assert.match(inline.stderr, /--evidence needs a value, and "" is not one/)
  assert.equal(run(root, 'check').status, 0)
})

// The parser refused a name that is not a flag, but a flag this verb does not
// take was a silent no-op: `check --state drift.json` printed PASS over a state
// it never compared.
test('a flag the verb does not take is refused, and names the verb that reads it', () => {
  const root = repo({ entries: [entry()] }, tree)
  const state = spawnSync(process.execPath, [BIN, 'check', '--root', root, '--state', 'drift.json'], { encoding: 'utf8' })
  assert.equal(state.status, 2)
  assert.match(state.stderr, /check does not take --state; drift reads it/)
  const md = spawnSync(process.execPath, [BIN, 'trace', 'legacy-thing', '--root', root, '--md', 'out.md'], { encoding: 'utf8' })
  assert.equal(md.status, 2)
  assert.match(md.stderr, /trace does not take --md; page reads it/)
  // The global flags stay global: --version is the tree's version said out loud.
  assert.equal(run(root, 'check').status, 0)
  // drift reads the flag: the refusal is about the missing file, not the flag.
  assert.doesNotMatch(run(root, 'drift', '--state', 'drift.json').stderr, /does not take --state/)
})

test('a directory code entry finds the annotation anywhere under it', () => {
  const root = repo({ entries: [entry({ code: ['labs/fixtures/'], proof: 'labs/fixtures/m.sh' })] },
    { 'lib/a.mjs': 'export {}\n', 'labs/fixtures/m.sh': '#!/bin/sh\n# BACKSTRUCT: legacy-thing - the harness\n' })
  assert.deepEqual(gates(root), { ok: true, findings: [] })
})
test('a directory code entry with no annotation under it fails', () => {
  const root = repo({ entries: [entry({ code: ['labs/fixtures/'], proof: 'labs/fixtures/m.sh' })] },
    { 'labs/fixtures/m.sh': '#!/bin/sh\n' })
  assert.match(JSON.stringify(gates(root)), /no BACKSTRUCT: legacy-thing annotation under labs\/fixtures\//)
})
test('a directory code entry does not take a longer id as its own', () => {
  // `\b` matches between `g` and `-`, so `legacy-thing-old` counted as evidence
  // for `legacy-thing` here while the file-path branch refused the same line.
  const root = repo({ entries: [entry({ code: ['labs/fixtures/'], proof: 'labs/fixtures/m.sh' })] },
    { 'labs/fixtures/m.sh': '#!/bin/sh\n# BACKSTRUCT: legacy-thing-old - a different entry\n' })
  assert.match(JSON.stringify(gates(root)), /no BACKSTRUCT: legacy-thing annotation under labs\/fixtures\//)
})
test('--help names the verbs and the flags, and exits 0', () => {
  const r = run(repo({ entries: [] }), '--help')
  assert.equal(r.status, 0)
  assert.match(r.stdout, /check/)
  assert.match(r.stdout, /--evidence/)
})
test('a live annotation on a retired id fails - a shim must not outlive its entry', () => {
  const root = repo({ entries: [], tombstones: [{ id: 'legacy-thing', kind: 'surface', what: '--old', replace: '--new', died: '1.9.0' }] }, tree)
  assert.match(JSON.stringify(gates(root)), /is retired - the annotation must be BACKSTRUCT-TOMBSTONE/)
})

test('a tombstone annotation on a live id fails', () => {
  const root = repo({ entries: [entry()] }, { 'lib/a.mjs': '// BACKSTRUCT: legacy-thing\n// BACKSTRUCT-TOMBSTONE: legacy-thing -> --new, died 1.9.0\n' })
  assert.match(JSON.stringify(gates(root)), /is a live entry - the tombstone form belongs to a retired id/)
})

test('a tombstone annotation on a retired id passes, and a tombstone annotation is not a code claim', () => {
  const dead = { entries: [], tombstones: [{ id: 'legacy-thing', kind: 'surface', what: '--old', replace: '--new', died: '1.9.0' }] }
  assert.equal(gates(repo(dead, { 'lib/a.mjs': '// BACKSTRUCT-TOMBSTONE: legacy-thing -> --new, died 1.9.0\n' })).ok, true)
  const live = repo({ entries: [entry()] }, { 'lib/a.mjs': '// BACKSTRUCT-TOMBSTONE: legacy-thing -> --new, died 1.9.0\n' })
  assert.match(JSON.stringify(gates(live)), /no BACKSTRUCT: legacy-thing annotation/)
})

test('findings are ordered by place, so two runs print the same bytes', () => {
  const root = repo({ entries: [entry({ id: 'zzz-thing', until: '1.9.0' }), entry({ id: 'aaa-thing', until: '1.9.0' })] }, tree)
  const where = gates(root).findings.map((f) => f.where)
  assert.deepEqual(where, [...where].sort())
})
test('an annotation inside a markdown fence or an inline span is an example, not a claim', () => {
  const root = repo({ scan: [{ glob: 'docs/*.md', comment: '<!--' }] },
    { 'docs/guide.md': '```js\n// BACKSTRUCT: sample-thing\n```\n\nWrite `BACKSTRUCT: other-thing` in the code.\n\n<!-- BACKSTRUCT: real-thing -->\n' })
  const text = JSON.stringify(gates(root))
  assert.doesNotMatch(text, /sample-thing has no entry/)
  assert.doesNotMatch(text, /other-thing has no entry/)
  assert.match(text, /real-thing has no entry/)
})
test('retire refuses an approver who is also the owner', () => {
  const root = repo({ entries: [entry({ owner: '@x' })] }, tree)
  const r = run(root, 'retire', 'legacy-thing', '--force', '--approver', '@x')
  assert.equal(r.status, 1)
  assert.match(errorOf(r), /separation of duties/)
})
test('a handle is one person in any case, with or without the @', () => {
  // `approver === owner` compared strings, so `@Dhaupin` approved `@dhaupin`'s
  // own retirement - one person, two spellings, and the rule meant to stop it.
  for (const approver of ['@X', 'x', ' @x ', 'X']) {
    const root = repo({ entries: [entry({ owner: '@x' })] }, tree)
    const r = run(root, 'retire', 'legacy-thing', '--force', '--approver', approver)
    assert.equal(r.status, 1, `${approver} approved the owner's retirement`)
    assert.match(errorOf(r), /separation of duties/)
  }
  // A different handle still approves, and the tombstone records both names.
  const root = repo({ entries: [entry({ owner: '@x' })] }, tree)
  assert.equal(run(root, 'retire', 'legacy-thing', '--force', '--approver', '@y', '--by', '@z', '--decision', 'x#1').status, 0)
  const t = JSON.parse(fs.readFileSync(path.join(root, 'back.json'), 'utf8')).tombstones[0]
  assert.equal(t.approver, '@y')
  assert.equal(t.retiredBy, '@z')
  // The tombstone records who retired and who approved, not the old owner: the
  // loader refuses `owner` on a tombstone for exactly that reason.
  assert.equal(t.owner, undefined)
})
test('check --evidence writes a bundle whose digests match the files', () => {
  const root = repo({ entries: [entry()] }, tree)
  const out = path.join(root, 'evidence')
  const r = spawnSync(process.execPath, [BIN, 'check', '--root', root, '--version', '1.10.0', '--evidence', out], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stdout + r.stderr)
  const manifest = JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8'))
  assert.ok(manifest.files.length >= 2, 'the registry and the report')
  for (const f of manifest.files) {
    const digest = createHash('sha256').update(fs.readFileSync(path.join(out, f.name))).digest('hex')
    assert.equal(digest, f.sha256, f.name)
  }
  const sums = fs.readFileSync(path.join(out, 'SHA256SUMS'), 'utf8').trim().split('\n')
  assert.deepEqual(sums.map((line) => line.split(/\s+/)[1]).sort(), ['back.json', 'manifest.json', 'report.json'], 'every file but SHA256SUMS itself')
  for (const line of sums) {
    const [digest, name] = line.split(/\s+/)
    assert.equal(createHash('sha256').update(fs.readFileSync(path.join(out, name))).digest('hex'), digest, `${name} digest in SHA256SUMS`)
  }
})
test('the evidence bundle records findings instead of hiding them', () => {
  const root = repo({ entries: [entry({ until: '1.9.0' })] }, tree)
  const out = path.join(root, 'evidence')
  const r = spawnSync(process.execPath, [BIN, 'check', '--root', root, '--version', '1.10.0', '--evidence', out], { encoding: 'utf8' })
  assert.equal(r.status, 1)
  const report = JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8'))
  assert.equal(report.ok, false)
  assert.match(JSON.stringify(report.findings), /until 1\.9\.0 passed/)
})

test('a code location with a line number is checked at that line', () => {
  const root = tmp()
  fs.mkdirSync(path.join(root, 'lib'))
  fs.writeFileSync(path.join(root, 'lib', 'a.mjs'), 'export {}\n// BACKSTRUCT: legacy-thing\n')
  const reg = { spec: 1, project: 't', untilScheme: 'semver', scan: [{ glob: 'lib/*.mjs', comment: '//' }], tombstones: [],
    entries: [{ id: 'legacy-thing', kind: 'surface', what: '--old', replace: '--new', since: '1.0.0', until: '2.0.0', deprecatedIn: '1.0.0', proof: 'lib/a.mjs', code: ['lib/a.mjs:2'], owner: '@x', why: 'the new flag replaced it' }] }
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify(reg))
  assert.equal(run(root, 'check').status, 0)
  reg.entries[0].code = ['lib/a.mjs:9']
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify(reg))
  const r = run(root, 'check')
  assert.equal(r.status, 1)
  assert.match(r.stdout, /lib\/a\.mjs:9 - the annotation is at lib\/a\.mjs:2/)
})

test('a directory is not a proof unless it carries a page', () => {
  const root = tmp()
  fs.mkdirSync(path.join(root, 'lib'))
  fs.writeFileSync(path.join(root, 'lib', 'a.mjs'), '// BACKSTRUCT: legacy-thing\n')
  const reg = { spec: 1, project: 't', untilScheme: 'semver', scan: [{ glob: 'lib/*.mjs', comment: '//' }], tombstones: [],
    entries: [{ id: 'legacy-thing', kind: 'surface', what: '--old', replace: '--new', since: '1.0.0', until: '2.0.0', deprecatedIn: '1.0.0', proof: 'lib', code: ['lib/a.mjs'], owner: '@x', why: 'the new flag replaced it' }] }
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify(reg))
  assert.match(run(root, 'check').stdout, /is a directory with no index\.md/)
  fs.writeFileSync(path.join(root, 'lib', 'index.md'), '# proof\n')
  assert.equal(run(root, 'check').status, 0)
})

test('a proof that is the registry is refused, by path and through a link', () => {
  // A proof is evidence the entry does not supply itself. `back.json` exists as
  // long as the entry does, so naming it made every such entry green while
  // nothing was exercised.
  const root = repo({ entries: [entry({ proof: 'back.json' })] }, tree)
  const literal = run(root, 'check')
  assert.equal(literal.status, 1)
  assert.match(literal.stdout, /proof back\.json is the registry itself - a claim cannot be its own evidence/)
  // A link to the registry is the same claim spelled differently.
  fs.symlinkSync(path.join(root, 'back.json'), path.join(root, 'linked-proof.json'))
  const reg = JSON.parse(fs.readFileSync(path.join(root, 'back.json'), 'utf8'))
  reg.entries[0].proof = 'linked-proof.json'
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify(reg))
  const linked = run(root, 'check')
  assert.equal(linked.status, 1)
  assert.match(linked.stdout, /proof linked-proof\.json is the registry itself/)
})

// The gate set is a public contract: findings name a gate, and every surface
// says "seven". A gate id nobody documented is how `back-fixture` shipped.
test('the code emits exactly the seven documented gate ids', () => {
  const fs = require('node:fs')
  const path = require('node:path')
  const src = fs.readFileSync(path.join(__dirname, '..', 'bin', 'backstruct.mjs'), 'utf8')
  const ids = new Set([...src.matchAll(/(?:add\('|gate: ')(back-[a-z-]+)'/g)].map((m) => m[1]))
  const seven = ['back-code', 'back-dates', 'back-order', 'back-proof', 'back-silent-alias', 'back-target', 'back-tombstone']
  assert.deepEqual([...ids].sort(), seven)
  const docs = fs.readFileSync(path.join(__dirname, '..', 'docs', 'gates.md'), 'utf8')
  const documented = new Set([...docs.matchAll(/^\| `(back-[a-z-]+)`/gm)].map((m) => m[1]))
  assert.deepEqual([...documented].sort(), seven)
})

test('a tombstone cannot have died before it was carried', () => {
  const out = gates(repo({ tombstones: [{ id: 'dead-one', kind: 'rename', what: 'old/path', replace: 'new/path', since: '2.0.0', died: '1.0.0' }] }, { 'lib/a.mjs': 'export {}\n' }))
  assert.equal(out.ok, false)
  assert.equal(out.findings[0].gate, 'back-tombstone')
  assert.match(out.findings[0].msg, /died 1\.0\.0 is before since 2\.0\.0/)
  assert.deepEqual(gates(repo({ tombstones: [{ id: 'dead-one', kind: 'rename', what: 'old/path', replace: 'new/path', since: '2.0.0', died: '3.0.0' }] }, { 'lib/a.mjs': 'export {}\n' })), { ok: true, findings: [] })
})

test('a tree with no version is a finding, and the bundle records null rather than 0.0.0', () => {
  const root = repo({ entries: [entry()] }, tree)
  fs.rmSync(path.join(root, 'package.json'))
  const out = path.join(root, 'evidence')
  // The gate that says "the version that ends this entry has arrived" cannot
  // run without a version, and a comparison that does not happen is not a pass.
  const r = spawnSync(process.execPath, [BIN, 'check', '--root', root, '--evidence', out], { encoding: 'utf8' })
  assert.equal(r.status, 1, r.stdout + r.stderr)
  assert.match(r.stdout, /no readable version/)
  assert.equal(JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8')).version, null)
  assert.equal(JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8')).version, null)
  const withVersion = spawnSync(process.execPath, [BIN, 'check', '--root', root, '--version', '1.10.0', '--evidence', out], { encoding: 'utf8' })
  assert.equal(withVersion.status, 0, withVersion.stdout + withVersion.stderr)
  assert.equal(JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8')).version, '1.10.0')
})

test('a version the scheme cannot read is a finding, not a comparison that never happens', () => {
  const root = repo({ entries: [entry()] }, tree)
  fs.writeFileSync(path.join(root, 'package.json'), '{"name":"t","version":"banana"}\n')
  const out = JSON.parse(spawnSync(process.execPath, [BIN, 'check', '--root', root, '--json'], { encoding: 'utf8' }).stdout)
  assert.equal(out.ok, false)
  assert.match(JSON.stringify(out.findings), /version \\"banana\\" is not a semver/)
  // The flag is the way out: a tree that is not a package can still be judged.
  assert.equal(spawnSync(process.execPath, [BIN, 'check', '--root', root, '--version', '1.10.0'], { encoding: 'utf8' }).status, 0)
})

test('a date-scheme tree needs no project version, because no comparison reads one', () => {
  const root = repo({ untilScheme: 'date', entries: [entry({ since: '2025-01-01', until: '2999-01-01', deprecatedIn: '2025-01-01' })] }, tree)
  fs.rmSync(path.join(root, 'package.json'))
  assert.equal(spawnSync(process.execPath, [BIN, 'check', '--root', root], { encoding: 'utf8' }).status, 0)
})

test('a value with a pipe, a tag and a newline cannot break the page it lands in', () => {
  const hostile = entry({ why: 'old | new <script>alert(1)</script>\nsecond line' })
  const root = repo({ entries: [hostile] }, tree)
  assert.equal(run(root, 'page', '--html', path.join(root, 'out.html')).status, 0)
  const md = fs.readFileSync(path.join(root, 'back', 'index.md'), 'utf8')
  assert.match(md, /old \\\| new &lt;script&gt;/, 'the pipe is escaped and the tag is inert')
  assert.doesNotMatch(md, /<script>/, 'a registry value is data, not markup')
  const html = fs.readFileSync(path.join(root, 'out.html'), 'utf8')
  assert.doesNotMatch(html, /<script>alert/, 'and the same value is escaped in the html surface')
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/)
})

test('a scan rule that matches no file is a finding, not a clean tree', () => {
  // The glob's syntax is the loader's business; whether the tree has a file for
  // it is the gate's. `src/**` after a move to `lib/` matched nothing, so the
  // annotation direction judged nothing and the tree looked clean.
  const root = repo({ scan: [{ glob: 'src/**', comment: '//' }] }, { 'lib/a.mjs': '// BACKSTRUCT: legacy-thing\n' })
  const [finding] = gates(root).findings
  assert.equal(finding.gate, 'back-code')
  assert.match(finding.msg, /glob "src\/\*\*" matched no file in this tree/)
  const withFile = repo({ scan: [{ glob: 'src/**', comment: '//' }] }, { 'src/a.mjs': 'export {}\n' })
  assert.deepEqual(gates(withFile), { ok: true, findings: [] })
})

test('a ~~~ fence is an example of the form, like a ``` fence', () => {
  const scan = [{ glob: 'docs/**', comment: '<!--' }]
  const tilde = repo({ scan }, { 'docs/x.md': '~~~\n<!-- BACKSTRUCT: shown-as-an-example -->\n~~~\n' })
  assert.deepEqual(gates(tilde), { ok: true, findings: [] })
  const backtick = repo({ scan }, { 'docs/x.md': '```\n<!-- BACKSTRUCT: shown-as-an-example -->\n```\n' })
  assert.deepEqual(gates(backtick), { ok: true, findings: [] })
})

test('a ``` block inside a ~~~ block does not close the outer fence', () => {
  const root = repo({ scan: [{ glob: 'docs/**', comment: '<!--' }] },
    { 'docs/x.md': '~~~markdown\n```\n<!-- BACKSTRUCT: still-an-example -->\n```\n~~~\n' })
  assert.deepEqual(gates(root), { ok: true, findings: [] })
})

test('a proof that is a URL is refused by the loader, not skipped by the gate', () => {
  // `resolve` reads https://host/x as https:/host/x, which passed the
  // containment test; the gate then skipped the existence check for anything
  // with a scheme, so the entry passed with no evidence at all.
  const r = run(repo({ entries: [entry({ proof: 'https://example.invalid/proof.json' })] }), 'check')
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match(r.stdout, /is a URL, not a path inside the tree/)
})

test('a proof that is a symlink out of the tree is refused, not read', () => {
  // The lexical containment test cannot see a link: `evidence/x.json` is inside
  // the tree, and the file it lands on is anywhere on the machine. The gate
  // passed a proof the tree does not carry.
  const root = repo({ entries: [entry({ proof: './evidence/x.json' })] }, tree)
  const outside = path.join(tmp(), 'outside.json')
  fs.writeFileSync(outside, '{"ok":true}\n')
  fs.mkdirSync(path.join(root, 'evidence'), { recursive: true })
  fs.symlinkSync(outside, path.join(root, 'evidence', 'x.json'))
  const r = run(root, 'check')
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match(r.stdout, /is a link out of the tree/)
})

test('a symlink that stays inside the tree is still a proof', () => {
  const root = repo({ entries: [entry({ proof: './evidence/alias.mjs' })] }, { ...tree, 'evidence/real.mjs': 'export {}\n' })
  fs.symlinkSync(path.join(root, 'evidence', 'real.mjs'), path.join(root, 'evidence', 'alias.mjs'))
  assert.deepEqual(gates(root), { ok: true, findings: [] })
})

test('page refuses to write through a symlink out of the tree', () => {
  const root = repo({ entries: [] }, {})
  const outside = path.join(tmp(), 'target.md')
  fs.writeFileSync(outside, 'untouched\n')
  fs.mkdirSync(path.join(root, 'docs'), { recursive: true })
  fs.symlinkSync(outside, path.join(root, 'docs', 'back.md'))
  const r = spawnSync(process.execPath, [BIN, 'page', '--md', 'docs/back.md', '--root', root, '--version', '1.10.0'], { encoding: 'utf8' })
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match(r.stdout + r.stderr, /is a link out of the tree/)
  assert.equal(fs.readFileSync(outside, 'utf8'), 'untouched\n')
})

test('page refuses to write through a dangling symlink, which would create its target', () => {
  const root = repo({ entries: [] }, {})
  const target = path.join(tmp(), 'created.md')
  fs.mkdirSync(path.join(root, 'docs'), { recursive: true })
  fs.symlinkSync(target, path.join(root, 'docs', 'back.md'))
  const r = spawnSync(process.execPath, [BIN, 'page', '--md', 'docs/back.md', '--root', root, '--version', '1.10.0'], { encoding: 'utf8' })
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.equal(fs.existsSync(target), false, 'the dangling target was created')
})

test('--evidence cannot be a directory link out of the tree', () => {
  const root = repo({ entries: [entry()] }, tree)
  const outside = tmp()
  fs.symlinkSync(outside, path.join(root, 'bundle'))
  const r = run(root, 'check', '--evidence', 'bundle')
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match(r.stdout, /is a link out of the tree/)
  assert.deepEqual(fs.readdirSync(outside), [])
})

const hasFifo = process.platform !== 'win32'
const mkfifo = (p) => require('node:child_process').execFileSync('mkfifo', [p])

test('a FIFO where the registry belongs is refused, not read', { skip: !hasFifo && 'no mkfifo on this platform' }, () => {
  // `readFileSync` on a FIFO blocks until a writer appears: `check` printed nothing
  // and never returned, so CI hung with no failing line to read.
  const root = tmp()
  mkfifo(path.join(root, 'back.json'))
  const r = spawnSync(process.execPath, [BIN, 'check', '--root', root], { encoding: 'utf8', timeout: 20000 })
  assert.equal(r.signal, null, 'the run was killed - it blocked on the FIFO')
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match(r.stdout + r.stderr, /is not a regular file/)
})

test('a FIFO where a drift state belongs is refused, not read', { skip: !hasFifo && 'no mkfifo on this platform' }, () => {
  const root = repo({ entries: [] }, {})
  mkfifo(path.join(root, 'state.json'))
  const r = spawnSync(process.execPath, [BIN, 'drift', '--state', 'state.json', '--root', root], { encoding: 'utf8', timeout: 20000 })
  assert.equal(r.signal, null, 'the run was killed - it blocked on the FIFO')
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match(r.stdout + r.stderr, /is not a regular file/)
})

test('a FIFO under a scan glob is a finding, not a hang', { skip: !hasFifo && 'no mkfifo on this platform' }, () => {
  const root = repo({ entries: [entry()] }, tree)
  mkfifo(path.join(root, 'lib', 'pipe.mjs'))
  const r = spawnSync(process.execPath, [BIN, 'check', '--root', root, '--version', '1.10.0', '--json'], { encoding: 'utf8', timeout: 20000 })
  assert.equal(r.signal, null, 'the run was killed - it blocked on the FIFO')
  const out = JSON.parse(r.stdout)
  assert.match(JSON.stringify(out.findings), /is not a regular file, so its annotations cannot be checked/)
})

test('a FIFO where the manifest beside the tool belongs is refused before any verb runs', { skip: !hasFifo && 'no mkfifo on this platform' }, () => {
  // In a checkout the tool's own manifest IS the tree's package.json, and that
  // read happens at import: every verb hung with no output at all. The copy is
  // what makes the two the same file.
  const root = repo({ entries: [] })
  fs.mkdirSync(path.join(root, 'bin'))
  fs.copyFileSync(BIN, path.join(root, 'bin', 'backstruct.mjs'))
  fs.rmSync(path.join(root, 'package.json'))
  mkfifo(path.join(root, 'package.json'))
  const r = spawnSync(process.execPath, [path.join(root, 'bin', 'backstruct.mjs'), 'check', '--root', root], { encoding: 'utf8', timeout: 20000 })
  assert.equal(r.signal, null, 'the run was killed - it blocked on the FIFO')
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match(r.stdout + r.stderr, /not a regular file/)
})

test('a FIFO where the changelog belongs is a finding, not a hang', { skip: !hasFifo && 'no mkfifo on this platform' }, () => {
  const root = repo({ entries: [] })
  mkfifo(path.join(root, 'CHANGELOG.md'))
  const r = spawnSync(process.execPath, [BIN, 'release', '--root', root, '--json'], { encoding: 'utf8', timeout: 20000 })
  assert.equal(r.signal, null, 'the run was killed - it blocked on the FIFO')
  assert.equal(r.status, 1, r.stdout + r.stderr)
  assert.match(JSON.stringify(JSON.parse(r.stdout).findings), /release-changelog.*is not a regular file/)
})

test('a FIFO where the fixture receipt belongs is refused, not read', { skip: !hasFifo && 'no mkfifo on this platform' }, () => {
  const root = repo({ entries: [] })
  fs.mkdirSync(path.join(root, '.backstruct', 'fixtures'), { recursive: true })
  mkfifo(path.join(root, '.backstruct', 'fixtures', 'receipt.json'))
  const r = spawnSync(process.execPath, [BIN, 'fixtures', '--root', root, '--json'], { encoding: 'utf8', timeout: 20000 })
  assert.equal(r.signal, null, 'the run was killed - it blocked on the FIFO')
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match(r.stdout, /not a regular file - the receipt/)
})

test('a FIFO where a page belongs is refused, not written into', { skip: !hasFifo && 'no mkfifo on this platform' }, () => {
  const root = repo({ entries: [] })
  fs.mkdirSync(path.join(root, 'back'), { recursive: true })
  mkfifo(path.join(root, 'back', 'pipe.md'))
  const r = spawnSync(process.execPath, [BIN, 'page', '--root', root, '--md', 'back/pipe.md', '--json'], { encoding: 'utf8', timeout: 20000 })
  assert.equal(r.signal, null, 'the run was killed - it blocked on the FIFO')
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match(r.stdout, /not a regular file - a generated page/)
})

test('verify: a FIFO where the tree receipt belongs is bundle-drift, not a hang', { skip: !hasFifo && 'no mkfifo on this platform' }, () => {
  const root = repo({ entries: [] }, { 'lib/a.mjs': 'export {}\n' })
  const fixtures = path.join(root, '.backstruct', 'fixtures')
  fs.mkdirSync(fixtures, { recursive: true })
  fs.writeFileSync(path.join(fixtures, 'receipt.json'), '{"fixtures":{}}\n')
  const made = spawnSync(process.execPath, [BIN, 'check', '--root', root, '--evidence', 'out/audit'], { encoding: 'utf8', timeout: 20000 })
  assert.equal(made.status, 0, made.stdout + made.stderr)
  // The bundle's copy is a file; the tree's is now a pipe. The comparison is the
  // one read that used to go straight at the path.
  fs.rmSync(path.join(fixtures, 'receipt.json'))
  mkfifo(path.join(fixtures, 'receipt.json'))
  // The positional is a path on this machine, resolved against the runner's cwd;
  // `--evidence` is a path in the tree. Name the bundle absolutely.
  const r = spawnSync(process.execPath, [BIN, 'verify', path.join(root, 'out', 'audit'), '--root', root, '--json'], { encoding: 'utf8', timeout: 20000 })
  assert.equal(r.signal, null, 'the run was killed - it blocked on the FIFO')
  const out = JSON.parse(r.stdout)
  assert.match(JSON.stringify(out.findings), /bundle-drift.*not a regular file/)
})

test('a globstar chain cannot make the scan exponential', () => {
  // Forty `**` segments compiled to forty nested repeats: `check` never returned.
  // The matcher settles each pair once, so the run is bounded by the two lengths.
  const deep = Array.from({ length: 30 }, () => 'a').join('/')
  const root = repo({ scan: [{ glob: `${Array.from({ length: 40 }, () => '**').join('/')}/x`, comment: '//' }] }, { [`${deep}/f.mjs`]: '// x\n' })
  const started = Date.now()
  const r = run(root, 'check')
  const took = Date.now() - started
  assert.ok(took < 15000, `the scan took ${took}ms - it is back to backtracking`)
  assert.equal(r.status, 1, r.stdout + r.stderr)
  assert.match(r.stdout, /matched no file/)
})

test('a trailing globstar still names a file, and one globstar is any depth', () => {
  const nested = { 'lib/a/b/c.mjs': '// BACKSTRUCT: legacy-thing - old flag\n' }
  const deepEntry = entry({ code: ['lib/a/b/c.mjs'], proof: 'lib/a/b/c.mjs' })
  assert.equal(gates(repo({ scan: [{ glob: 'lib/**', comment: '//' }], entries: [deepEntry] }, nested)).ok, true)
  assert.equal(gates(repo({ scan: [{ glob: 'lib/**/*.mjs', comment: '//' }], entries: [deepEntry] }, nested)).ok, true)
  const shallow = gates(repo({ scan: [{ glob: 'lib/*.mjs', comment: '//' }], entries: [entry()] }, nested))
  assert.match(JSON.stringify(shallow), /matched no file/)
})

test('a shim or an artifact that names a replacement fails back-target', () => {
  // The kind table in the docs says both carry `null`: a shim is the translation
  // and an artifact is the frozen thing, so neither is a pointer at a successor.
  const shim = gates(repo({ entries: [entry({ kind: 'shim', what: 'translates --old', replace: '--new' })] }, tree))
  assert.equal(shim.ok, false)
  assert.match(shim.findings[0].msg, /a shim carries no replace - it is the translation itself/)
  const artifact = gates(repo({ entries: [entry({ kind: 'artifact', what: 'fixtures/v1', replace: 'fixtures/v2' })] }, tree))
  assert.equal(artifact.ok, false)
  assert.match(artifact.findings[0].msg, /an artifact carries no replace - it is the frozen artifact itself/)
  for (const kind of ['shim', 'artifact']) {
    const nulled = gates(repo({ entries: [entry({ kind, what: kind === 'shim' ? 'translates --old' : 'fixtures/v1', replace: null })] }, tree))
    assert.deepEqual(nulled, { ok: true, findings: [] }, kind)
  }
})

test('a pack vocabulary that will not parse is refused by name, not swallowed', () => {
  const lint = path.join(__dirname, '..', 'packs', 'public', 'backstruct-relations', 'lint.mjs')
  const vocab = path.join(__dirname, '..', 'packs', 'public', 'backstruct-relations', 'refusals.json')
  const original = fs.readFileSync(vocab, 'utf8')
  try {
    fs.writeFileSync(vocab, '{ "codes": [ ')
    const broken = spawnSync(process.execPath, [lint], { encoding: 'utf8' })
    assert.equal(broken.status, 1, 'a vocabulary that cannot be read judges nothing, so it is not a clean run')
    assert.match(broken.stderr, /refusals\.json: is not JSON/)
    fs.writeFileSync(vocab, '{"codes":[{"code":"x","section":"no-such-profile"}]}')
    const misaimed = spawnSync(process.execPath, [lint], { encoding: 'utf8' })
    assert.equal(misaimed.status, 1)
    assert.match(misaimed.stderr, /not a heading in SPEC\.md|not a heading/)
  } finally {
    fs.writeFileSync(vocab, original)
  }
})

// A registry may spell one file four ways - the loader resolves all of them
// inside the tree - and the scan keys an annotation by the walk's own spelling.
// Compared verbatim, `./lib/a.mjs` read "no annotation here" about a file whose
// annotation was on line 1, and the exit code said the entry was unproven.
test('a code location is matched to its annotation in every spelling of the path', () => {
  for (const spelled of ['lib/a.mjs', './lib/a.mjs', 'lib//a.mjs', 'lib/./a.mjs', './lib/a.mjs:1', 'lib/a.mjs:1']) {
    const report = gates(repo({ entries: [entry({ code: [spelled] })] }, tree))
    assert.deepEqual(report.findings, [], `${spelled} lost its annotation`)
  }
  // The same spellings still fail on a file with no annotation: the fix is a
  // normalisation, not a blanket accept.
  for (const spelled of ['lib/a.mjs', './lib/a.mjs', 'lib//a.mjs']) {
    const report = gates(repo({ entries: [entry({ code: [spelled] })] }, { 'lib/a.mjs': 'export {}\n' }))
    assert.match(JSON.stringify(report.findings), /no BACKSTRUCT: legacy-thing annotation/, `${spelled} passed with no annotation`)
  }
  // And a line number is still judged against the annotation's own line.
  const wrong = gates(repo({ entries: [entry({ code: ['./lib/a.mjs:9'] })] }, { 'lib/a.mjs': 'export {}\n// BACKSTRUCT: legacy-thing\n' }))
  assert.match(JSON.stringify(wrong.findings), /lib\/a\.mjs:9 - the annotation is at lib\/a\.mjs:2/)
})
