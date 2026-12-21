// SPEC 5: --json is the same data the human output renders, on every verb.
// plan and trace used to print a bare array while everything else printed an
// object with `ok`, so a consumer had to branch on the shape before it could
// branch on the result.
const { test } = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const BIN = path.join(__dirname, '..', 'bin', 'backstruct.mjs')
const env = { ...process.env }
for (const k of Object.keys(env)) if (k.startsWith('npm_config_') || k.startsWith('npm_lifecycle_')) delete env[k]

const tree = () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-json-'))
  fs.mkdirSync(path.join(root, 'lib'), { recursive: true })
  fs.writeFileSync(path.join(root, 'lib', 'a.mjs'), '// BACKSTRUCT: legacy-thing\n')
  fs.writeFileSync(path.join(root, 'package.json'), '{"name":"t","version":"1.0.0"}\n')
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify({
    spec: 1, project: 't', untilScheme: 'semver', scan: [{ glob: 'lib/**/*.mjs', comment: '//' }],
    entries: [{ id: 'legacy-thing', kind: 'surface', what: '--old', replace: '--new', since: '1.0.0', until: '2.0.0', deprecatedIn: '1.0.0', why: 'the frame replaced it', owner: '@x', proof: 'lib/a.mjs', code: ['lib/a.mjs'] }],
    tombstones: [],
  }, null, 2) + '\n')
  return root
}
const run = (root, ...args) => spawnSync(process.execPath, [BIN, ...args, '--root', root, '--json'], { encoding: 'utf8', env })

test('every verb that answers prints one object with ok', () => {
  const root = tree()
  for (const v of [['check'], ['plan'], ['trace', 'legacy-thing'], ['page'], ['fixtures']]) {
    const r = run(root, ...v)
    assert.equal(r.status, 0, `${v[0]}: ${r.stderr}`)
    const out = JSON.parse(r.stdout)
    assert.equal(Array.isArray(out), false, `${v[0]} printed an array`)
    assert.equal(out.ok, true, `${v[0]} printed no ok`)
  }
  fs.rmSync(root, { recursive: true, force: true })
})

test('a refusal is the same envelope on every verb', () => {
  const root = tree()
  for (const v of [['trace'], ['retire', 'no-such-id'], ['drift']]) {
    const r = run(root, ...v)
    assert.equal(r.status, 2, `${v[0]} should be usage`)
    const out = JSON.parse(r.stdout)
    assert.equal(out.ok, false)
    assert.equal(out.error.code, 2)
    assert.equal(r.stderr, '')
  }
  fs.rmSync(root, { recursive: true, force: true })
})

// JSON keeps the last of two identical keys, so a file can show two claims and
// hand the tool one: the diff a reviewer approved is not the registry that runs.
test('a key that appears twice in one object is refused, not silently last-wins', () => {
  const root = tree()
  const reg = fs.readFileSync(path.join(root, 'back.json'), 'utf8')
    .replace('"until": "2.0.0",', '"until": "2.0.0",\n    "until": "9.9.9",')
  fs.writeFileSync(path.join(root, 'back.json'), reg)
  const r = run(root, 'check')
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match(JSON.parse(r.stdout).error.message, /the key "until" appears twice in one object/)
})

test('a duplicate nested inside a fixture is refused too', () => {
  const root = tree()
  const reg = fs.readFileSync(path.join(root, 'back.json'), 'utf8')
    .replace('"code": [', '"fixtures": [{ "registry": "npm", "spec": "left-pad@1.0.0", "spec": "left-pad@1.0.1" }],\n    "code": [')
  fs.writeFileSync(path.join(root, 'back.json'), reg)
  const r = run(root, 'check')
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match(JSON.parse(r.stdout).error.message, /the key "spec" appears twice/)
})

test('an escaped spelling of the same key is the same key', () => {
  const root = tree()
  const reg = fs.readFileSync(path.join(root, 'back.json'), 'utf8')
    .replace('"until": "2.0.0",', '"until": "2.0.0",\n    "\\u0075ntil": "9.9.9",')
  fs.writeFileSync(path.join(root, 'back.json'), reg)
  const r = run(root, 'check')
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match(JSON.parse(r.stdout).error.message, /the key "until" appears twice/)
})

test('the same key in two sibling objects is legal', () => {
  const root = tree()
  const reg = JSON.parse(fs.readFileSync(path.join(root, 'back.json'), 'utf8'))
  reg.entries.push({ ...reg.entries[0], id: 'legacy-other', what: '--older', replace: '--newer', code: ['lib/b.mjs'], proof: 'lib/b.mjs' })
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify(reg, null, 2))
  fs.writeFileSync(path.join(root, 'lib', 'b.mjs'), '// BACKSTRUCT: legacy-other\n')
  const r = run(root, 'check')
  assert.equal(r.status, 0, r.stdout + r.stderr)
})

test('plan --json carries the findings its own gate run produced', () => {
  const root = tree()
  const reg = JSON.parse(fs.readFileSync(path.join(root, 'back.json'), 'utf8'))
  reg.entries[0].proof = 'lib/gone.mjs'
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify(reg, null, 2))
  const j = JSON.parse(run(root, 'plan').stdout)
  assert.deepEqual(Object.keys(j).sort(), ['entries', 'findings', 'ok'])
  assert.match(JSON.stringify(j.findings), /proof lib\/gone\.mjs not found/)
})
