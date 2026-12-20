// The old version itself, materialized and digested - and checkable offline.
const { test } = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const BIN = path.join(__dirname, '..', 'bin', 'backstruct.mjs')
const dirs = []
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-fx-')); dirs.push(d); return d }
test.after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }) })

function repo() {
  const root = tmp()
  const pkg = path.join(root, 'oldpkg')
  fs.mkdirSync(pkg)
  fs.writeFileSync(path.join(pkg, 'package.json'), JSON.stringify({ name: 'oldpkg', version: '1.6.0' }))
  fs.writeFileSync(path.join(pkg, 'index.js'), 'module.exports = 1\n')
  const entry = { id: 'legacy-thing', kind: 'data', what: 'oldpkg@1.6.0', replace: 'oldpkg@2.0.0', since: '1.0.0', until: '2.0.0', from: '1.6.0', to: '2.0.0', proof: 'oldpkg/package.json', code: ['oldpkg/index.js'], owner: '@x', fixtures: [{ registry: 'npm', spec: './oldpkg' }] }
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify({ spec: 1, project: 't', untilScheme: 'semver', scan: [{ glob: '**/*.js', comment: '//' }, { glob: '**/*.json', comment: '//' }], entries: [entry], tombstones: [] }, null, 2))
  fs.writeFileSync(path.join(root, 'oldpkg', 'index.js'), 'module.exports = 1\n// BACKSTRUCT: legacy-thing\n')
  return root
}
// The suite rides `npm publish` via prepublishOnly, and npm exports its own
// config to lifecycle scripts: a dry-run would make the nested pack a no-op.
const env = { ...process.env }
for (const k of Object.keys(env)) if (k.startsWith('npm_config_') || k.startsWith('npm_lifecycle_')) delete env[k]
const run = (root, ...args) => spawnSync(process.execPath, [BIN, ...args, '--root', root, '--version', '1.10.0', '--json'], { encoding: 'utf8', env })
const findings = (root) => JSON.parse(run(root, 'check').stdout).findings.map((f) => `${f.gate} ${f.msg}`).join('\n')

test('a declared fixture with no receipt is a finding, not a skip', () => {
  assert.match(findings(repo()), /back-proof no receipt for npm:\.\/oldpkg/)
})

test('fixtures materializes the old version, and check then passes', () => {
  const root = repo()
  const r = run(root, 'fixtures')
  assert.equal(r.status, 0, r.stdout + r.stderr)
  const out = JSON.parse(r.stdout)
  assert.equal(out.ok, true, r.stdout + r.stderr)
  assert.equal(out.materialized.length, 1, 'the machine sees what the human line shows')
  assert.match(out.materialized[0].sha256, /^[0-9a-f]{64}$/)
  const receipt = JSON.parse(fs.readFileSync(path.join(root, '.backstruct', 'fixtures', 'receipt.json'), 'utf8'))
  const rec = receipt.fixtures['legacy-thing:npm:./oldpkg']
  assert.ok(rec, 'a receipt per fixture')
  assert.match(rec.sha256, /^[0-9a-f]{64}$/)
  assert.match(findings(root), /^$/)
})

test('a fixture that changed under its receipt fails the gate', () => {
  const root = repo()
  run(root, 'fixtures')
  const receipt = JSON.parse(fs.readFileSync(path.join(root, '.backstruct', 'fixtures', 'receipt.json'), 'utf8'))
  const file = path.join(root, receipt.fixtures['legacy-thing:npm:./oldpkg'].file)
  fs.writeFileSync(file, 'tampered')
  assert.match(findings(root), /does not match its receipt/)
})

test('an ambient npm dry-run does not turn materialization into a no-op', () => {
  const root = repo()
  const r = spawnSync(process.execPath, [BIN, 'fixtures', '--root', root, '--version', '1.10.0', '--json'], { encoding: 'utf8', env: { ...env, npm_config_dry_run: 'true' } })
  assert.equal(r.status, 0, r.stdout + r.stderr)
  const receipt = JSON.parse(fs.readFileSync(path.join(root, '.backstruct', 'fixtures', 'receipt.json'), 'utf8'))
  assert.ok(receipt.fixtures['legacy-thing:npm:./oldpkg'], 'the artifact was really packed')
})
