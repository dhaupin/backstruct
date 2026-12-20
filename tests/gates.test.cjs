// A registry is a claim; the gates are the check; this file checks the check.
const { test } = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const BIN = path.join(__dirname, '..', 'bin', 'backstruct.mjs')
const dirs = []
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-')); dirs.push(d); return d }
test.after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }) })

function repo(registry, files = {}) {
  const root = tmp()
  const base = { spec: 1, project: 't', untilScheme: 'semver', scan: [{ glob: 'lib/*.mjs' }], entries: [], tombstones: [] }
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify({ ...base, ...registry }, null, 2))
  for (const [rel, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true })
    fs.writeFileSync(path.join(root, rel), body)
  }
  return root
}
const run = (root, ...args) => spawnSync(process.execPath, [BIN, ...args, '--root', root, '--version', '1.10.0', '--json'], { encoding: 'utf8' })
const gates = (root) => JSON.parse(run(root, 'check').stdout)

const entry = (over = {}) => ({ id: 'legacy-thing', kind: 'surface', what: '--old', replace: '--new', since: '1.0.0', until: '2.0.0', proof: 'lib/a.mjs', code: ['lib/a.mjs'], owner: '@x', ...over })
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
  assert.equal(refused.status, 2)
  assert.match(refused.stderr, /still exists/)
  assert.equal(run(root, 'retire', 'legacy-thing', '--force', '--decision', 'x#2').status, 0)
  const after = JSON.parse(fs.readFileSync(path.join(root, 'back.json'), 'utf8'))
  assert.equal(after.entries.length, 0)
  assert.equal(after.tombstones[0].died, '1.10.0')
})
test('page writes markdown and html', () => {
  const root = repo({ entries: [entry()] }, tree)
  assert.equal(run(root, 'page', '--html', path.join(root, 'out.html')).status, 0)
  assert.match(fs.readFileSync(path.join(root, 'back', 'index.md'), 'utf8'), /legacy-thing/)
  assert.match(fs.readFileSync(path.join(root, 'out.html'), 'utf8'), /legacy-thing/)
})
test('a tombstone with a null replace fails - key presence is not a claim', () => {
  const root = repo({ tombstones: [{ id: 'dead', kind: 'surface', what: '--dead', replace: null, died: '1.9.0' }] })
  assert.match(JSON.stringify(gates(root)), /no replace/)
})
test('retire refuses an entry with no replace', () => {
  const root = repo({ entries: [entry({ replace: null })] }, tree)
  const r = run(root, 'retire', 'legacy-thing')
  assert.equal(r.status, 2)
  assert.match(r.stderr, /no replace/)
})
test('a directory code entry finds the annotation anywhere under it', () => {
  const root = repo({ entries: [entry({ code: ['labs/fixtures/'], proof: 'labs/fixtures/m.sh' })] },
    { 'labs/fixtures/m.sh': '#!/bin/sh\n# BACKSTRUCT: legacy-thing - the harness\n' })
  assert.deepEqual(gates(root), { ok: true, findings: [] })
})
test('a directory code entry with no annotation under it fails', () => {
  const root = repo({ entries: [entry({ code: ['labs/fixtures/'], proof: 'labs/fixtures/m.sh' })] },
    { 'labs/fixtures/m.sh': '#!/bin/sh\n' })
  assert.match(JSON.stringify(gates(root)), /no BACKSTRUCT: legacy-thing annotation under labs\/fixtures\//)
})
test('an id the annotation grammar cannot express fails back-id', () => {
  const root = repo({ entries: [entry({ id: 'Legacy Thing' })] }, { 'lib/a.mjs': '// BACKSTRUCT: Legacy Thing\nexport {}\n' })
  assert.match(JSON.stringify(gates(root)), /back-id.*not annotatable/)
})
test('a tombstone id with a colon fails back-id', () => {
  const root = repo({ tombstones: [{ id: 'dead:flag', kind: 'surface', what: '--dead', replace: '--new', died: '1.9.0' }] })
  assert.match(JSON.stringify(gates(root)), /back-id/)
})
