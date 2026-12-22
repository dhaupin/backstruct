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
  const entry = { id: 'legacy-thing', kind: 'data', what: 'oldpkg@1.6.0', replace: 'oldpkg@2.0.0', since: '1.0.0', until: '2.0.0', from: '1.6.0', to: '2.0.0', proof: 'oldpkg/package.json', code: ['oldpkg/index.js'], owner: '@x', why: 'the old tarball is what a 1.x consumer installs', fixtures: [{ registry: 'npm', spec: './oldpkg' }] }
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

test('a receipt that is not a receipt is refused, not read as an empty one', () => {
  // `5`, `null`, `[]` and `{}` are valid JSON and each crashed the reader on
  // `Object.hasOwn(undefined, ...)` - an internal-error bug report for a file the
  // tree broke. Reading them as "nothing was materialized" instead would let the
  // prune delete the artifacts beside them.
  for (const body of ['5\n', 'null\n', '[]\n', '{}\n', '{"fixtures":[]}\n']) {
    const root = repo()
    fs.mkdirSync(path.join(root, '.backstruct', 'fixtures'), { recursive: true })
    fs.writeFileSync(path.join(root, '.backstruct', 'fixtures', 'receipt.json'), body)
    const r = run(root, 'check')
    assert.equal(r.status, 2, `${body.trim()} was not refused: ${r.stdout}`)
    assert.match(JSON.parse(r.stdout).error.message, /is not a receipt - a receipt is/, body)
    assert.doesNotMatch(r.stdout, /internal error/, body)
  }
  // The well-formed empty receipt still means what it says: no receipt yet.
  const root = repo()
  fs.mkdirSync(path.join(root, '.backstruct', 'fixtures'), { recursive: true })
  fs.writeFileSync(path.join(root, '.backstruct', 'fixtures', 'receipt.json'), '{"fixtures":{}}\n')
  assert.match(findings(root), /back-proof no receipt for npm:\.\/oldpkg/)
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

test('two versions of one package get a directory each, not a shared tarball', () => {
  const root = repo()
  const pkg2 = path.join(root, 'oldpkg2')
  fs.mkdirSync(pkg2)
  fs.writeFileSync(path.join(pkg2, 'package.json'), JSON.stringify({ name: 'oldpkg2', version: '1.0.0' }))
  fs.writeFileSync(path.join(pkg2, 'index.js'), 'module.exports = 2\n')
  const reg = JSON.parse(fs.readFileSync(path.join(root, 'back.json'), 'utf8'))
  reg.entries[0].fixtures = [{ registry: 'npm', spec: './oldpkg' }, { registry: 'npm', spec: './oldpkg2' }]
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify(reg, null, 2))

  const first = JSON.parse(run(root, 'fixtures').stdout)
  assert.equal(first.ok, true, JSON.stringify(first.findings))
  assert.equal(first.materialized.length, 2)
  const dirs = first.materialized.map((m) => path.dirname(m.file))
  assert.equal(new Set(dirs).size, 2, `one directory per fixture: ${dirs.join(', ')}`)
  assert.match(findings(root), /^$/)

  // a re-run is deterministic: the same digests, and still no finding
  const second = JSON.parse(run(root, 'fixtures').stdout)
  assert.deepEqual(second.materialized.map((m) => m.sha256), first.materialized.map((m) => m.sha256))
  assert.match(findings(root), /^$/)
})

test('a fixture nobody declares any more loses its receipt and its directory', () => {
  const root = repo()
  run(root, 'fixtures')
  const fx = path.join(root, '.backstruct', 'fixtures')
  assert.ok(fs.readdirSync(fx).length > 1, 'one directory and a receipt')

  const reg = JSON.parse(fs.readFileSync(path.join(root, 'back.json'), 'utf8'))
  reg.entries[0].fixtures = []
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify(reg, null, 2))
  assert.equal(run(root, 'fixtures').status, 0)
  assert.deepEqual(fs.readdirSync(fx), ['receipt.json'], 'the cache is exactly the receipt')
  assert.match(findings(root), /^$/)
})

test('a failed re-run keeps the receipt and the artifact it already has', () => {
  const root = repo()
  run(root, 'fixtures')
  fs.writeFileSync(path.join(root, 'oldpkg', 'package.json'), 'not a manifest\n')

  const r = run(root, 'fixtures')
  assert.equal(r.status, 1, 'the failed materialization is a finding')
  assert.match(JSON.parse(r.stdout).findings[0].msg, /cannot materialize/)
  const receipt = JSON.parse(fs.readFileSync(path.join(root, '.backstruct', 'fixtures', 'receipt.json'), 'utf8'))
  assert.ok(receipt.fixtures['legacy-thing:npm:./oldpkg'], 'offline does not lose evidence')
  assert.match(findings(root), /^$/, 'the artifact is still verifiable')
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

test('a corrupt receipt is refused, and the artifacts it accounted for survive', () => {
  // The receipt is the evidence for the artifacts beside it, and the prune
  // deletes whatever it does not account for - so an unreadable receipt read
  // as "nothing was ever materialized" would delete every fixture it holds.
  const root = repo()
  assert.equal(run(root, 'fixtures').status, 0)
  const receiptPath = path.join(root, '.backstruct', 'fixtures', 'receipt.json')
  const artifact = path.join(root, JSON.parse(fs.readFileSync(receiptPath, 'utf8')).fixtures['legacy-thing:npm:./oldpkg'].file)
  assert.ok(fs.existsSync(artifact), 'the fixture was not materialized')

  fs.writeFileSync(receiptPath, '{not json')
  const r = run(root, 'fixtures')
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match(JSON.parse(r.stdout).error.message, /receipt\.json is not valid JSON/)
  assert.ok(fs.existsSync(artifact), 'the unreadable receipt took the artifact with it')
})

test('a failed materialization names the package manager reason, not "no output"', () => {
  // `npm pack --silent` suppresses its own diagnosis: a missing package exits 1
  // with an empty stderr, so the gate said "no output" and named no cause.
  const root = repo()
  const reg = JSON.parse(fs.readFileSync(path.join(root, 'back.json'), 'utf8'))
  reg.entries[0].fixtures = [{ registry: 'npm', spec: './no-such-package' }]
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify(reg, null, 2))

  const r = run(root, 'fixtures')
  assert.equal(r.status, 1, r.stdout + r.stderr)
  const msg = JSON.parse(r.stdout).findings[0].msg
  assert.match(msg, /could not read package\.json/i, msg)
  assert.doesNotMatch(msg, /no output/, msg)
})

test('a registry that cannot be reached is quoted in its own words, not a stack frame', () => {
  const root = repo()
  const reg = JSON.parse(fs.readFileSync(path.join(root, 'back.json'), 'utf8'))
  reg.entries[0].fixtures = [{ registry: 'npm', spec: 'left-pad@1.3.0' }]
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify(reg, null, 2))
  const r = spawnSync(process.execPath, [BIN, 'fixtures', '--root', root, '--json'], { encoding: 'utf8', env: { ...env, npm_config_registry: 'http://127.0.0.1:9/' } })
  assert.equal(r.status, 1, r.stdout + r.stderr)
  const msg = JSON.parse(r.stdout).findings[0].msg
  assert.match(msg, /failed, reason:|ECONNREFUSED/)
  assert.doesNotMatch(msg, /at [A-Za-z]+\.|node_modules/, 'the reader needs the sentence, not npm\'s stack')
})

test('a materializer that is not installed says so', () => {
  const root = repo()
  const r = spawnSync(process.execPath, [BIN, 'fixtures', '--root', root, '--json'], { encoding: 'utf8', env: { ...env, PATH: '/nonexistent' } })
  assert.equal(r.status, 1, r.stdout + r.stderr)
  assert.match(JSON.parse(r.stdout).findings[0].msg, /npm is not on PATH/)
})

test('a fixture finding names the record the way every other finding does', () => {
  const root = repo()
  const reg = JSON.parse(fs.readFileSync(path.join(root, 'back.json'), 'utf8'))
  reg.entries[0].fixtures = [{ registry: 'cargo', spec: 'oldpkg@1.6.0' }]
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify(reg, null, 2))
  const r = run(root, 'fixtures')
  assert.equal(r.status, 1, r.stdout + r.stderr)
  assert.equal(JSON.parse(r.stdout).findings[0].where, 'back.json:legacy-thing')
})

test('a --dir that is not a fixture cache is refused before the prune can delete it', () => {
  const root = repo()
  const keep = path.join(root, 'keepme')
  fs.mkdirSync(keep)
  fs.writeFileSync(path.join(keep, 'notes.txt'), 'mine\n')
  const r = spawnSync(process.execPath, [BIN, 'fixtures', '--root', root, '--dir', root, '--json'], { encoding: 'utf8', env })
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match(JSON.parse(r.stdout).error.message, /that is not a fixture cache, and the prune would delete it/)
  assert.ok(fs.existsSync(path.join(keep, 'notes.txt')), 'the tree survives a wrong --dir')
  assert.ok(fs.existsSync(path.join(root, 'back.json')))
})

test('a receipt that names a file outside its cache is a refusal, and nothing is pruned', () => {
  const root = repo()
  assert.equal(run(root, 'fixtures').status, 0)
  const cache = path.join(root, '.backstruct', 'fixtures')
  const receipt = JSON.parse(fs.readFileSync(path.join(cache, 'receipt.json'), 'utf8'))
  const key = Object.keys(receipt.fixtures)[0]
  const file = receipt.fixtures[key].file
  receipt.fixtures[key].file = file.replace('.backstruct/fixtures/', '../../../')
  fs.writeFileSync(path.join(cache, 'receipt.json'), JSON.stringify(receipt))
  const r = spawnSync(process.execPath, [BIN, 'fixtures', '--root', root, '--json'], { encoding: 'utf8', env })
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match(JSON.parse(r.stdout).error.message, /which is not in \.backstruct\/fixtures/)
  const left = fs.readdirSync(cache).filter((n) => n !== 'receipt.json')
  assert.equal(left.length, 1, 'the artifact the receipt no longer accounts for is still on disk')
})

// A spec reaches `npm pack` and `pip download`, and both read a URL or any path
// on the machine. The loader takes the two shapes it can vouch for: a package
// (name[@version]) or a `./`-relative artifact this tree carries.
test('a fixture spec that is a URL or an absolute path is refused before anything runs', () => {
  for (const spec of ['https://example.invalid/x.tgz', 'file:///etc/passwd', '/etc', '../..', 'file:../x.tgz']) {
    const root = repo()
    const reg = JSON.parse(fs.readFileSync(path.join(root, 'back.json'), 'utf8'))
    reg.entries[0].fixtures = [{ registry: 'npm', spec }]
    fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify(reg, null, 2))
    const r = run(root, 'check')
    assert.equal(r.status, 2, `${spec}: ${r.stdout}${r.stderr}`)
    assert.match(JSON.parse(r.stdout).error.message, /is not a package spec or a path in this tree/)
  }
})

test('a package spec and a committed ./ path are both accepted', () => {
  for (const spec of ['left-pad@1.3.0', '@scope/pkg@2.0.0-rc.1', 'requests==2.31.0', './oldpkg']) {
    const root = repo()
    const reg = JSON.parse(fs.readFileSync(path.join(root, 'back.json'), 'utf8'))
    reg.entries[0].fixtures = [{ registry: 'npm', spec }]
    fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify(reg, null, 2))
    const r = run(root, 'check')
    assert.doesNotMatch(r.stdout + r.stderr, /is not a package spec/, `${spec} was refused`)
  }
})
