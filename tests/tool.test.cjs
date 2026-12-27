// The tool battery: every verb, its exit code, and the message a caller
// branches on. The content tests judge the docs; these judge the behaviour the
// docs describe. A verb whose refusal stopped refusing still exits 0, so the
// only way to know is to walk it on a tree built to fail.

const test = require('node:test')
const assert = require('node:assert')
const { mkdtempSync, writeFileSync, mkdirSync, rmSync, readFileSync, existsSync, symlinkSync, unlinkSync, copyFileSync } = require('node:fs')
const { join, dirname } = require('node:path')
const { tmpdir } = require('node:os')
const { spawnSync, execFileSync } = require('node:child_process')

const ROOT = join(dirname(__filename), '..')
const BIN = join(ROOT, 'bin', 'backstruct.mjs')

/** Run a verb in a tree and hand back its exit code and both streams. */
// A crash is not a refusal: an uncaught throw exits 1 as well, so a code-only
// assertion cannot tell the two apart and a crash would be reported as whatever
// the assertion happened to expect. Every run is checked for a stack trace
// before the test sees it.
const run = (cwd, args) => {
  const r = spawnSync(process.execPath, [BIN, ...args], { cwd, encoding: 'utf8' })
  const both = `${r.stdout}${r.stderr}`
  const crash = /^\s+at .+:\d+:\d+/m.test(both) || /node:internal\/modules\/run_main/.test(both)
  if (crash) throw new Error(`backstruct ${args.join(' ')} crashed instead of answering (exit ${r.status}):\n${both}`)
  return { code: r.status, out: r.stdout, err: r.stderr, both }
}

/** A tree with one live alias and everything the gates want from it. */
const tree = (entries, extra = {}) => {
  const dir = mkdtempSync(join(tmpdir(), 'backstruct-tool-'))
  mkdirSync(join(dir, 'lib'))
  mkdirSync(join(dir, 'proofs'))
  writeFileSync(join(dir, 'lib', 'api.js'), 'export const oldName = 1\n')
  writeFileSync(join(dir, 'proofs', 'old.md'), 'the proof\n')
  // A tree that names no version cannot compare an `until` with the version it is
  // at, so `check` refuses it: the fixture is a package, and says so.
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'fixture', version: '1.0.0' }, null, 2))
  writeFileSync(
    join(dir, 'back.json'),
    JSON.stringify({ spec: 1, project: 'fixture', untilScheme: 'semver', scan: [{ glob: 'lib/**', comment: '//' }], entries, ...extra }, null, 2),
  )
  return dir
}

const alias = (over = {}) => ({
  id: 'old-name', kind: 'alias', what: 'oldName', why: 'renamed', owner: 'ana',
  proof: 'proofs/old.md', since: '1.0.0', until: '2.0.0', resolves: false, replace: 'new-name',
  ...over,
})

test('the help names every verb and exits 0 without reading a tree', () => {
  const dir = mkdtempSync(join(tmpdir(), 'backstruct-help-'))
  const r = run(dir, ['--help'])
  assert.equal(r.code, 0)
  for (const verb of ['check', 'plan', 'trace', 'fixtures', 'retire', 'page', 'drift', 'release', 'verify']) {
    assert.match(r.out, new RegExp(`^ {2}${verb}\\b`, 'm'), `the help does not list ${verb}`)
  }
})

test('a flag the tool does not know is a usage error, not a quiet check', () => {
  const dir = tree([alias()])
  const r = run(dir, ['--evidance', 'out'])
  assert.equal(r.code, 2)
  assert.match(r.both, /evidance|unknown|unrecognized/i)
})

test('an empty flag value is a usage error, never the working directory', () => {
  const dir = tree([alias()])
  const r = run(dir, ['check', '--root', ''])
  assert.equal(r.code, 2)
})

test('check: a clean tree passes, and --json says ok', () => {
  const dir = tree([alias()])
  const plain = run(dir, ['check'])
  assert.equal(plain.code, 0, plain.both)
  assert.match(plain.out, /check: PASS/)
  const json = run(dir, ['check', '--json'])
  assert.equal(json.code, 0)
  const data = JSON.parse(json.out)
  assert.equal(data.ok, true)
  assert.deepEqual(data.findings, [])
})

test('check: a deprecation with no since is a finding, and --json carries it', () => {
  const dir = tree([alias({ since: undefined })])
  const r = run(dir, ['check', '--json'])
  assert.equal(r.code, 1)
  const data = JSON.parse(r.out)
  assert.equal(data.ok, false)
  assert.ok(data.findings.some((f) => f.gate === 'back-dates'), JSON.stringify(data.findings))
})

test('check: a proof that does not exist is a finding', () => {
  const dir = tree([alias({ proof: 'proofs/gone.md' })])
  const r = run(dir, ['check'])
  assert.equal(r.code, 1)
  assert.match(r.both, /back-proof/)
})

test('plan: a clean tree lists the entry as carried, not retirable', () => {
  const dir = tree([alias()])
  const r = run(dir, ['plan', '--json'])
  assert.equal(r.code, 0, r.both)
  const data = JSON.parse(r.out)
  assert.equal(data.entries.length, 1)
  assert.equal(data.entries[0].id, 'old-name')
  assert.ok(data.entries[0].blocked, 'a live proof and an unreachable version both block')
})

test('trace: a live entry, a tombstone, and a name nobody wrote down', () => {
  const dir = tree([alias()])
  const live = run(dir, ['trace', 'oldName', '--json'])
  assert.equal(live.code, 0)
  assert.equal(JSON.parse(live.out).matches[0].state, 'live')

  const missing = run(dir, ['trace', 'nobody-wrote-this', '--json'])
  assert.equal(missing.code, 0)
  assert.deepEqual(JSON.parse(missing.out).matches, [])
})

test('retire: every refusal, and the tombstone it writes when nothing blocks', () => {
  const dir = tree([alias()])

  const noVersion = run(dir, ['retire', 'old-name', '--decision', 'ADR-1', '--why', 'gone'])
  assert.equal(noVersion.code, 2, 'a missing --version is the call\'s fault')
  assert.match(noVersion.both, /needs --version/, 'the refusal names the flag, not just the exit code')

  const selfApproved = run(dir, ['retire', 'old-name', '--approver', 'ana', '--decision', 'ADR-1', '--why', 'gone', '--version', '2.0.0'])
  assert.equal(selfApproved.code, 1)
  assert.match(selfApproved.both, /approver must differ/)

  const liveProof = run(dir, ['retire', 'old-name', '--approver', 'bo', '--decision', 'ADR-1', '--why', 'gone', '--version', '2.0.0'])
  assert.equal(liveProof.code, 1)
  assert.match(liveProof.both, /still exists/)

  rmSync(join(dir, 'proofs', 'old.md'))
  const ok = run(dir, ['retire', 'old-name', '--approver', 'bo', '--decision', 'ADR-1', '--why', 'gone', '--version', '2.0.0', '--json'])
  assert.equal(ok.code, 0, ok.both)
  const written = JSON.parse(readFileSync(join(dir, 'back.json'), 'utf8'))
  assert.equal(written.entries.length, 0)
  assert.equal(written.tombstones[0].died, '2.0.0')
  assert.equal(written.tombstones[0].approver, 'bo')
  assert.equal(run(dir, ['check']).code, 0, 'a tree with a tombstone still passes')

  const again = run(dir, ['trace', 'oldName', '--json'])
  assert.equal(JSON.parse(again.out).matches[0].state, 'retired')
})

test('fixtures: materializes, records a digest, and refuses tampered or missing bytes', () => {
  const dir = tree([alias({ fixtures: [{ registry: 'npm', spec: './vendor/oldpkg-1.0.0.tgz' }] })])
  mkdirSync(join(dir, 'vendor'))
  const pkg = mkdtempSync(join(tmpdir(), 'backstruct-pkg-'))
  mkdirSync(join(pkg, 'package'))
  writeFileSync(join(pkg, 'package', 'package.json'), JSON.stringify({ name: 'oldpkg', version: '1.0.0' }))
  writeFileSync(join(pkg, 'package', 'index.js'), 'module.exports = 1\n')
  execFileSync('tar', ['-czf', join(dir, 'vendor', 'oldpkg-1.0.0.tgz'), '-C', pkg, 'package'])

  assert.equal(run(dir, ['check']).code, 1, 'no receipt yet')
  const made = run(dir, ['fixtures', '--json'])
  assert.equal(made.code, 0, made.both)
  assert.equal(JSON.parse(made.out).materialized.length, 1)
  assert.equal(run(dir, ['check']).code, 0, 'the receipt makes the claim checkable')

  const materialized = join(dir, '.backstruct', 'fixtures', 'old-name--npm--.-vendor-oldpkg-1.0.0.tgz', 'oldpkg-1.0.0.tgz')
  assert.ok(existsSync(materialized), 'the fixture landed where the receipt says')
  writeFileSync(materialized, 'tampered\n')
  const tampered = run(dir, ['check'])
  assert.equal(tampered.code, 1)
  assert.match(tampered.both, /does not match its receipt/)

  rmSync(materialized)
  const gone = run(dir, ['check'])
  assert.equal(gone.code, 1)
  assert.match(gone.both, /is gone/)
})

test('page: writes the registry page and refuses to overwrite the ledger', () => {
  const dir = tree([alias()])
  const ok = run(dir, ['page', '--json'])
  assert.equal(ok.code, 0, ok.both)
  assert.ok(existsSync(join(dir, 'back', 'index.md')))
  const before = readFileSync(join(dir, 'back.json'), 'utf8')
  const refused = run(dir, ['page', '--md', 'back.json'])
  assert.notEqual(refused.code, 0, 'page --md back.json used to overwrite the registry')
  assert.equal(readFileSync(join(dir, 'back.json'), 'utf8'), before, 'the ledger is untouched')
})

test('drift: refuses a missing stone, a stone with no commit, and an unknown revision', () => {
  const dir = tree([alias()])
  execFileSync('git', ['init', '-q', '.'], { cwd: dir })
  execFileSync('git', ['add', '-A'], { cwd: dir })
  execFileSync('git', ['-c', 'user.name=a', '-c', 'user.email=a@b.c', 'commit', '-qm', 'one'], { cwd: dir })
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'fixture', version: '1.0.0' }))

  assert.equal(run(dir, ['drift', '--state', 'nope.md']).code, 2)

  writeFileSync(join(dir, 'no-commit.md'), 'version: 1.0.0\n')
  const noCommit = run(dir, ['drift', '--state', 'no-commit.md'])
  assert.equal(noCommit.code, 1)
  assert.match(noCommit.both, /drift-provenance/)

  writeFileSync(join(dir, 'unknown.md'), 'commit: deadbeef\nversion: 1.0.0\n')
  const unknown = run(dir, ['drift', '--state', 'unknown.md'])
  assert.equal(unknown.code, 1)
  assert.match(unknown.both, /drift-commit/)

  const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: dir, encoding: 'utf8' }).trim()
  writeFileSync(join(dir, 'STATE.md'), `commit: ${head}\nversion: 1.0.0\n`)
  const clean = run(dir, ['drift', '--state', 'STATE.md'])
  assert.equal(clean.code, 0, clean.both)
  // The human line names the commit and the version it agreed with; the object is
  // the same data. `{ ok, findings }` alone cannot tell a stone compared against
  // the right commit from one compared against another.
  const asJson = JSON.parse(run(dir, ['drift', '--state', 'STATE.md', '--json']).out)
  assert.equal(asJson.commit, head, 'drift --json names the commit it compared')
  assert.equal(asJson.version, '1.0.0', 'drift --json names the version it compared')
})

test('release: the post is matched as a whole version token, v or no v', () => {
  const dir = tree([alias()])
  mkdirSync(join(dir, 'docs', 'discussions'), { recursive: true })
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'fixture', version: '1.0.0' }))
  writeFileSync(join(dir, 'CHANGELOG.md'), '# Changelog\n\n## [1.0.0] - 2026-01-01\n\n- shipped\n')
  const post = (name, says = '1.0.0') => {
    for (const f of require('node:fs').readdirSync(join(dir, 'docs', 'discussions'))) unlinkSync(join(dir, 'docs', 'discussions', f))
    writeFileSync(join(dir, 'docs', 'discussions', name), `---\nversion: ${says}\n---\n\nshipped\n`)
    return run(dir, ['release'])
  }
  // The v is a spelling, not part of the version: a post named `1.0.0.md` is the
  // same whole token as `v1.0.0.md`, and refusing it said "no post" about a post
  // sitting right there.
  assert.equal(post('1.0.0.md').code, 0, 'a post named 1.0.0.md is the announcement for 1.0.0')
  assert.equal(post('v1.0.0.md').code, 0)
  assert.equal(post('announcing-v1.0.0.md').code, 0)
  assert.equal(post('v1-0-0.md').code, 0, 'the dashed spelling is the same version')
  // A post for a DIFFERENT version must not announce this one. `(?![0-9])` only
  // closed a directly adjacent digit, so `v1.0.0.1.md` satisfied 1.0.0.
  for (const [name, why] of [
    ['v1.0.0.1.md', 'a dotted suffix is a different version'],
    ['v1.0.10.md', 'a longer last field is a different version'],
    ['v1.0.0-rc.1.md', 'a prerelease is a different version'],
    ['v11.0.0.md', 'a longer first field is a different version'],
  ]) {
    const r = post(name)
    assert.equal(r.code, 1, `${name} must not announce 1.0.0 (${why})`)
    assert.match(r.both, /release-post/, name)
  }
})

test('release: an [Unreleased] under a dated heading is that release\'s notes', () => {
  const dir = tree([alias()])
  mkdirSync(join(dir, 'docs', 'discussions'), { recursive: true })
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'fixture', version: '1.2.0' }))
  writeFileSync(join(dir, 'CHANGELOG.md'), '# Changelog\n\n## [1.2.0] - 2026-01-01\n\n- shipped\n\n## [Unreleased]\n\n- pending work\n')
  writeFileSync(join(dir, 'docs', 'discussions', 'announcing-v1.2.0.md'), '---\ntitle: announcing v1.2.0\nversion: 1.2.0\n---\n\nshipped\n')
  const r = run(dir, ['release'])
  assert.equal(r.code, 1, r.both)
  assert.match(r.both, /release-unreleased/)
  assert.match(r.both, /would ship as that release\'s notes/)
})

test('release: the manifest, the notes and the post are one version', () => {
  const dir = tree([alias()])
  mkdirSync(join(dir, 'docs', 'discussions'), { recursive: true })
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'fixture', version: '1.2.0' }))
  // A mid-cycle [Unreleased] carrying entries is what the section is for: the
  // gate that refused it reddened every branch that tracked its work, and the
  // harm it named is already the top-heading check's (coreforge#334 retired the
  // same rule in the shell).
  writeFileSync(join(dir, 'CHANGELOG.md'), '# Changelog\n\n## [Unreleased]\n\n- a thing\n\n## [1.2.0] - 2026-01-01\n\n- shipped\n')
  const unreleased = run(dir, ['release'])
  assert.equal(unreleased.code, 1, 'the post is missing, so the run still fails')
  assert.doesNotMatch(unreleased.both, /release-unreleased/, 'a pending section above the dated headings is not a finding')
  assert.match(unreleased.both, /release-post/)

  writeFileSync(join(dir, 'CHANGELOG.md'), '# Changelog\n\n## [1.2.0] - 2026-01-01\n\n- shipped\n')
  writeFileSync(join(dir, 'docs', 'discussions', 'announcing-v1.2.0.md'), '---\ntitle: announcing v1.2.0\nversion: 1.2.0\n---\n\nshipped\n')
  const clean = run(dir, ['release', '--json'])
  assert.equal(clean.code, 0, clean.both)
  assert.equal(JSON.parse(clean.out).ok, true)

  const mismatch = run(dir, ['release', '--version', '1.3.0'])
  assert.equal(mismatch.code, 1)
  assert.match(mismatch.both, /release-pkg/)
})

test('the registry loader refuses a grammar it cannot trust, as a usage error', () => {
  const dir = tree([alias(), alias({ why: 'second copy' })])
  const r = run(dir, ['check'])
  assert.equal(r.code, 2, 'a duplicate id is the registry\'s fault, not a finding')
  assert.match(r.both, /old-name/)

  const outside = tree([alias({ proof: '../etc/passwd' })])
  assert.equal(run(outside, ['check']).code, 2, 'a proof outside the tree is refused at load')
})

test('a required field of spaces is an unset variable, not a record', () => {
  // `"why": " "` met "a record with no reason is a rule nobody can evaluate"
  // while saying nothing, and the generated page rendered a blank cell.
  for (const patch of [{ why: ' ' }, { owner: '  ' }, { what: '\t' }, { replace: ' ' }]) {
    const dir = tree([alias(patch)])
    const r = run(dir, ['check'])
    assert.equal(r.code, 2, `${JSON.stringify(patch)} was accepted: ${r.both}`)
    assert.match(r.both, /is blank - a string of spaces is an unset variable, not a record/)
  }
  // null is still the schema's "nothing here": a key move's replace.
  const keyMove = tree([{ ...alias(), kind: 'key', replace: null, migration: 'docs/migrate.md' }])
  assert.notEqual(run(keyMove, ['check']).code, 2)
})

// The evidence bundle is a verdict with a receipt. sha256sum proves the files
// are the ones the manifest names; it cannot prove the verdict is the tool's,
// because a report edited to `ok: true` with its digests recomputed passes every
// hash check. `verify` judges the bundle's arithmetic, its subject, and - the
// part no digest can do - a second run.
const bundle = (dir) => {
  const r = run(dir, ['check', '--evidence', 'out/audit'])
  return r
}

test('verify: a bundle the tool just wrote reproduces, and says so', () => {
  const dir = tree([alias()])
  const built = bundle(dir)
  assert.equal(built.code, 0, built.both)
  const v = run(dir, ['verify', 'out/audit'])
  assert.equal(v.code, 0, v.both)
  assert.match(v.out, /digests agree, report reproduced \(0 finding\(s\)/)
  const json = run(dir, ['verify', 'out/audit', '--json'])
  assert.equal(JSON.parse(json.out).ok, true)
})

test('verify: a bundle that audits a failing tree reproduces its findings', () => {
  const dir = tree([alias()])
  rmSync(join(dir, 'proofs', 'old.md'))
  const built = bundle(dir)
  assert.equal(built.code, 1, 'the tree fails, so check exits 1')
  const v = run(dir, ['verify', 'out/audit'])
  assert.equal(v.code, 0, v.both)
  assert.match(v.out, /report reproduced \(1 finding\(s\)/)
})

test('verify: the second run is judged at the version the bundle records', () => {
  // The bundle was cut at 2.0.0, where the entry is due. package.json says
  // 1.0.0, so a second run at the manifest's version finds nothing and the
  // difference lands on the bundle as if it had lied.
  const dir = tree([alias()])
  const cut = run(dir, ['check', '--version', '2.0.0', '--evidence', 'out/audit'])
  assert.equal(cut.code, 1, cut.both)
  assert.match(cut.both, /until 2\.0\.0 passed \(at 2\.0\.0\)/)
  const v = run(dir, ['verify', 'out/audit'])
  assert.equal(v.code, 0, v.both)
  assert.match(v.out, /report reproduced \(1 finding\(s\)/)
})

test('verify: the JSON carries what the human line says', () => {
  const dir = tree([alias()])
  assert.equal(bundle(dir).code, 0)
  const human = run(dir, ['verify', 'out/audit'])
  assert.equal(human.code, 0, human.both)
  const machine = run(dir, ['verify', 'out/audit', '--json'])
  assert.equal(machine.code, 0, machine.both)
  const body = JSON.parse(machine.out)
  // SPEC 1: `--json` is the same data the human output renders, no less. The line
  // names the count and the day; the object has to name them too, or a CI gate
  // cannot tell a reproduction from a reproduction by another grammar.
  assert.match(human.out, new RegExp(`\\(${body.reproduced} finding\\(s\\), dated ${body.date}`), human.out)
  assert.equal(typeof body.date, 'string')
  assert.equal(body.reproduced, 0)
  assert.equal(body.registry, 'back.json')
  assert.equal(body.cutBy, body.judgedBy, 'a bundle this tool just cut was cut by this tool')
  assert.deepEqual(body.findings, [])
})

test('verify: a tree that moved under a fixed registry is not reproduced', () => {
  const dir = tree([alias()])
  assert.equal(bundle(dir).code, 0)
  rmSync(join(dir, 'proofs', 'old.md'))
  const v = run(dir, ['verify', 'out/audit'])
  assert.equal(v.code, 1, v.both)
  assert.match(v.both, /bundle-rerun/)
  assert.match(v.both, /the second run found 1 finding\(s\), the bundle records 0/)
})

test('verify: run from another tree, the finding names both projects', () => {
  // The bundle records the registry's name, not the tree's path, so `verify`
  // judges the tree it is run in (`--root`, default: cwd). Standing in the
  // wrong tree produced "the tree moved since the bundle was cut" about a
  // registry that had not moved - the reader was sent to cut a fresh bundle
  // instead of to pass --root.
  const cut = tree([alias()])
  assert.equal(bundle(cut).code, 0)
  const other = tree([alias()])
  writeFileSync(join(other, 'back.json'), JSON.stringify({ spec: 1, project: 'somebody-else', untilScheme: 'semver', scan: [{ glob: 'lib/**', comment: '//' }], entries: [alias()] }, null, 2))
  const v = run(other, ['verify', join(cut, 'out', 'audit')])
  assert.equal(v.code, 1, v.both)
  assert.match(v.both, /bundle-drift/)
  assert.match(v.both, /is project "somebody-else"/)
  assert.match(v.both, /this bundle audits "fixture"/)
  assert.match(v.both, /pass --root/)
  assert.doesNotMatch(v.both, /the tree moved/, 'a wrong working directory is not a moved tree')
  // The same bundle against the tree it audits reproduces.
  const right = run(cut, ['verify', 'out/audit'])
  assert.equal(right.code, 0, right.both)
})

test('verify: a laundered verdict with every digest recomputed is still caught', () => {
  const dir = tree([alias()])
  rmSync(join(dir, 'proofs', 'old.md'))
  assert.equal(bundle(dir).code, 1)
  const { createHash } = require('node:crypto')
  const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex')
  const base = join(dir, 'out', 'audit')
  const report = JSON.parse(readFileSync(join(base, 'report.json'), 'utf8'))
  assert.equal(report.findings.length, 1, 'the fixture must start with a finding to erase')
  report.findings = []
  report.ok = true
  writeFileSync(join(base, 'report.json'), `${JSON.stringify(report, null, 2)}\n`)
  const manifest = JSON.parse(readFileSync(join(base, 'manifest.json'), 'utf8'))
  for (const f of manifest.files) f.sha256 = sha(join(base, f.name))
  writeFileSync(join(base, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  const sums = [...manifest.files.map((f) => f.name), 'manifest.json'].map((n) => `${sha(join(base, n))}  ${n}`)
  writeFileSync(join(base, 'SHA256SUMS'), `${sums.join('\n')}\n`)
  const v = run(dir, ['verify', 'out/audit'])
  assert.equal(v.code, 1, v.both)
  assert.match(v.both, /bundle-rerun/, 'the second run is the only judge left, and it must judge')
  assert.match(v.both, /bundle records 0/)
})

test('verify: a digest that does not match the bytes is named', () => {
  const dir = tree([alias()])
  assert.equal(bundle(dir).code, 0)
  writeFileSync(join(dir, 'out', 'audit', 'report.json'), '{"ok":true,"findings":[]}\n')
  const v = run(dir, ['verify', 'out/audit'])
  assert.equal(v.code, 1)
  assert.match(v.both, /bundle-digest: report\.json/)
})

// A bundle's manifest and report are two statements of one run, and a file that
// does not parse is not a file whose contents agree. Neither gate had a test that
// names it, so either could have stopped firing without a red.
const resign = (dir, name, text) => {
  const at = join(dir, 'out', 'audit')
  writeFileSync(join(at, name), text)
  const { createHash } = require('node:crypto')
  const digest = createHash('sha256').update(text).digest('hex')
  const sums = readFileSync(join(at, 'SHA256SUMS'), 'utf8')
    .split('\n')
    .map((l) => (l.endsWith(`  ${name}`) ? `${digest}  ${name}` : l))
    .join('\n')
  writeFileSync(join(at, 'SHA256SUMS'), sums)
}

test('verify: a manifest that disagrees with the report is named by gate', () => {
  const dir = tree([alias()])
  assert.equal(bundle(dir).code, 0)
  const at = join(dir, 'out', 'audit', 'manifest.json')
  const manifest = JSON.parse(readFileSync(at, 'utf8'))
  manifest.project = 'somewhere-else'
  resign(dir, 'manifest.json', JSON.stringify(manifest, null, 2) + '\n')
  const v = run(dir, ['verify', 'out/audit'])
  assert.equal(v.code, 1)
  assert.match(v.both, /bundle-agree: project: manifest says "somewhere-else", the report says "fixture"/)
})

test('verify: a report that does not parse is named by gate', () => {
  const dir = tree([alias()])
  assert.equal(bundle(dir).code, 0)
  resign(dir, 'report.json', '{"ok": true, "findings": [}')
  const v = run(dir, ['verify', 'out/audit'])
  assert.equal(v.code, 1)
  assert.match(v.both, /bundle-json: report\.json: is not JSON/)
})

test('verify: a SHA256SUMS with CRLF endings is one finding, not nine', () => {
  // A checkout or an editor that rewrote the file made every line malformed, and
  // the cascade read as the sums, the stray files and the manifest: nine defects
  // for one cause, none of them naming it.
  const dir = tree([alias()])
  assert.equal(bundle(dir).code, 0)
  const sums = join(dir, 'out', 'audit', 'SHA256SUMS')
  writeFileSync(sums, readFileSync(sums, 'utf8').replace(/\n/g, '\r\n'))
  const v = run(dir, ['verify', 'out/audit'])
  assert.equal(v.code, 1)
  assert.match(v.both, /bundle-sums: SHA256SUMS: uses CRLF line endings - the digests still agree, but `sha256sum -c` reads every line as malformed/)
  assert.doesNotMatch(v.both, /is not "<sha256>  <file>"/)
  assert.doesNotMatch(v.both, /bundle-stray/)
  assert.doesNotMatch(v.both, /bundle-manifest/)
})

// `bundle-manifest` was the one gate in the tool with no test that named it: it
// printed only inside a `doesNotMatch`, so all four of its refusals could stop
// firing and the suite stayed green. Each is a tamper a digest check cannot hear:
// the sums still agree with the bytes, and the manifest - the bundle's one
// self-describing document - is the thing that lies.
test('verify: a manifest that disagrees with SHA256SUMS is named by gate', () => {
  const sha = (p) => require('node:crypto').createHash('sha256').update(readFileSync(p)).digest('hex')
  const build = () => {
    const dir = tree([alias()])
    assert.equal(bundle(dir).code, 0)
    return dir
  }

  // A files[] row that names nothing: a manifest with a hole in it.
  {
    const dir = build()
    const at = join(dir, 'out', 'audit', 'manifest.json')
    const manifest = JSON.parse(readFileSync(at, 'utf8'))
    manifest.files.push({ sha256: 'a'.repeat(64) })
    resign(dir, 'manifest.json', `${JSON.stringify(manifest, null, 2)}\n`)
    const v = run(dir, ['verify', 'out/audit'])
    assert.equal(v.code, 1)
    assert.match(v.both, /bundle-manifest: manifest\.json: a files\[\] row names no file/)
  }

  // A row the sums do not carry: the manifest claims a file the bundle's root of
  // trust never listed, which is how a file is added to a bundle without a digest.
  {
    const dir = build()
    const at = join(dir, 'out', 'audit', 'manifest.json')
    const manifest = JSON.parse(readFileSync(at, 'utf8'))
    manifest.files.push({ name: 'ghost.json', sha256: 'b'.repeat(64) })
    resign(dir, 'manifest.json', `${JSON.stringify(manifest, null, 2)}\n`)
    const v = run(dir, ['verify', 'out/audit'])
    assert.equal(v.code, 1)
    assert.match(v.both, /bundle-manifest: manifest\.json: ghost\.json is in files\[\] but not in SHA256SUMS/)
  }

  // A recorded digest that is not the bytes while SHA256SUMS still agrees: the
  // two documents now describe different bundles, and only their comparison says so.
  {
    const dir = build()
    const at = join(dir, 'out', 'audit', 'manifest.json')
    const manifest = JSON.parse(readFileSync(at, 'utf8'))
    const row = manifest.files.find((f) => f.name === 'report.json')
    row.sha256 = '0'.repeat(64)
    resign(dir, 'manifest.json', `${JSON.stringify(manifest, null, 2)}\n`)
    const v = run(dir, ['verify', 'out/audit'])
    assert.equal(v.code, 1)
    assert.match(v.both, new RegExp(`bundle-manifest: manifest\\.json: report\\.json is recorded as ${'0'.repeat(12)}\\.\\.\\., the bytes hash to ${sha(join(dir, 'out', 'audit', 'report.json')).slice(0, 12)}`))
  }

  // The manifest is the one document SHA256SUMS cannot carry a row for from inside
  // itself, so its own digest is the line a launderer deletes. Nothing else reads it.
  {
    const dir = build()
    const sums = join(dir, 'out', 'audit', 'SHA256SUMS')
    writeFileSync(sums, readFileSync(sums, 'utf8').split('\n').filter((l) => !l.endsWith('  manifest.json')).join('\n'))
    const v = run(dir, ['verify', 'out/audit'])
    assert.equal(v.code, 1)
    assert.match(v.both, /bundle-manifest: manifest\.json: SHA256SUMS does not carry the manifest itself - the one document an auditor cannot otherwise check/)
  }
})

test('verify: a second argument after the bundle is a usage error', () => {
  const dir = tree([alias()])
  assert.equal(bundle(dir).code, 0)
  const v = run(dir, ['verify', 'out/audit', 'extra'])
  assert.equal(v.code, 2)
  assert.match(v.both, /unexpected argument "extra" after verify/)
})

// `verify` was missing from the arity table, so `verify <bundle> extra` judged
// the bundle and dropped the second word - the one shape every other verb
// refuses. A verb added to VERB_FLAGS without an ARITY entry gets the same hole.
test('every verb declares its positional arity', () => {
  const src = readFileSync(BIN, 'utf8')
  const table = (name) => {
    const at = src.indexOf(`const ${name} = {`)
    assert.ok(at > 0, `${name} not found in the source`)
    return src.slice(at, src.indexOf('\n}', at))
  }
  const arity = new Set([...table('ARITY').matchAll(/(\w+):\s*\d+/g)].map((m) => m[1]))
  const verbs = [...table('VERB_FLAGS').matchAll(/^ {2}(\w+):/gm)].map((m) => m[1])
  assert.ok(verbs.length >= 9, `expected the nine verbs, found ${verbs.length}`)
  for (const verb of verbs) assert.ok(arity.has(verb), `${verb} has no ARITY entry, so a trailing argument is dropped silently`)
})

test('verify: a file the bundle does not own is named', () => {
  const dir = tree([alias()])
  assert.equal(bundle(dir).code, 0)
  writeFileSync(join(dir, 'out', 'audit', 'notes.txt'), 'an annotation nobody signed\n')
  const v = run(dir, ['verify', 'out/audit'])
  assert.equal(v.code, 1)
  assert.match(v.both, /bundle-stray: notes\.txt/)
})

test('a bundle from a tree that names its registry something else still verifies', () => {
  // The bundle copies the registry as `back.json`, so the name it had is lost -
  // and every finding's `where` starts with that name. A tree at `alt.json` cut
  // a bundle whose second run could never agree with it.
  const dir = tree([alias()])
  copyFileSync(join(dir, 'back.json'), join(dir, 'alt.json'))
  const cut = run(dir, ['check', '--registry', 'alt.json', '--evidence', 'out/audit'])
  assert.equal(cut.code, 0, cut.both)
  const report = JSON.parse(readFileSync(join(dir, 'out', 'audit', 'report.json'), 'utf8'))
  assert.equal(report.registry, 'alt.json')
  const v = run(dir, ['verify', 'out/audit'])
  assert.equal(v.code, 0, v.both)
  assert.match(v.both, /report reproduced/)
  // And the drift guard names the registry the report was made from.
  writeFileSync(join(dir, 'alt.json'), `${readFileSync(join(dir, 'alt.json'), 'utf8')}\n`)
  const drifted = run(dir, ['verify', 'out/audit'])
  assert.equal(drifted.code, 1)
  assert.match(drifted.both, /bundle-drift: alt\.json: is not the registry the bundle copied/)
})

test('a bundle is not written into the tool\'s own cache', () => {
  // `.backstruct` is the fixture prune's, so a bundle there made `fixtures`
  // refuse the whole cache, and git does not carry the cache anyway.
  const dir = tree([alias()])
  for (const where of ['.backstruct', '.backstruct/fixtures/audit']) {
    const r = run(dir, ['check', '--evidence', where])
    assert.equal(r.code, 2, r.both)
    assert.match(r.both, /is inside \.backstruct - that directory is the tool's own cache/)
    assert.equal(existsSync(join(dir, where)), false, `${where} was created`)
  }
  assert.equal(bundle(dir).code, 0)
})

test('a directory standing in a bundle name is refused, not an internal error', () => {
  // The bundle unlinks the names it owns before writing them; a directory in
  // one of them made unlinkSync throw EISDIR, reported as a bug in the tool.
  const dir = tree([alias()])
  mkdirSync(join(dir, 'out', 'audit', 'report.json'), { recursive: true })
  const r = run(dir, ['check', '--evidence', 'out/audit'])
  assert.equal(r.code, 2, r.both)
  assert.match(r.both, /out\/audit\/report\.json is not a regular file - the bundle owns 5 names/)
  assert.doesNotMatch(r.both, /internal error/)
  // The empty-directory path still writes a bundle that verifies.
  rmSync(join(dir, 'out', 'audit', 'report.json'), { recursive: true, force: true })
  assert.equal(bundle(dir).code, 0)
  assert.equal(run(dir, ['verify', 'out/audit']).code, 0)
})

test('verify: a symlink in the bundle is a pointer, not a copy', () => {
  // The listing came from `walk`, which skips links: a bundle carrying
  // `extra.txt -> /etc/hostname` verified as REPRODUCED, and one whose
  // `back.json` was a link to the live tree verified as a copy of that tree.
  const dir = tree([alias()])
  assert.equal(bundle(dir).code, 0)
  const base = join(dir, 'out', 'audit')
  symlinkSync('/etc/hostname', join(base, 'extra.txt'))
  const stray = run(dir, ['verify', 'out/audit'])
  assert.equal(stray.code, 1)
  assert.match(stray.both, /bundle-stray: extra\.txt: is a symlink - a bundle carries the bytes, not a pointer to them/)
  unlinkSync(join(base, 'extra.txt'))
  // The registry the bundle carries, replaced by a link to the tree's own.
  unlinkSync(join(base, 'back.json'))
  symlinkSync(join(dir, 'back.json'), join(base, 'back.json'))
  const linked = run(dir, ['verify', 'out/audit'])
  assert.equal(linked.code, 1)
  assert.match(linked.both, /bundle-stray: back\.json: is a symlink/)
})

test('verify: a report whose verdict and list disagree is caught without a rerun', () => {
  const dir = tree([alias()])
  assert.equal(bundle(dir).code, 0)
  const { createHash } = require('node:crypto')
  const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex')
  const base = join(dir, 'out', 'audit')
  const report = JSON.parse(readFileSync(join(base, 'report.json'), 'utf8'))
  report.ok = false
  writeFileSync(join(base, 'report.json'), `${JSON.stringify(report, null, 2)}\n`)
  const manifest = JSON.parse(readFileSync(join(base, 'manifest.json'), 'utf8'))
  for (const f of manifest.files) f.sha256 = sha(join(base, f.name))
  writeFileSync(join(base, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  const sums = [...manifest.files.map((f) => f.name), 'manifest.json'].map((n) => `${sha(join(base, n))}  ${n}`)
  writeFileSync(join(base, 'SHA256SUMS'), `${sums.join('\n')}\n`)
  const v = run(dir, ['verify', 'out/audit'])
  assert.equal(v.code, 1)
  assert.match(v.both, /bundle-report: report\.json: says ok=false with 0 finding\(s\)/)
})

test('verify: a bundle is refused when the tree has no registry to judge it against', () => {
  const dir = tree([alias()])
  assert.equal(bundle(dir).code, 0)
  const elsewhere = mkdtempSync(join(tmpdir(), 'backstruct-noreg-'))
  const v = run(elsewhere, ['verify', join(dir, 'out', 'audit')])
  assert.equal(v.code, 1, v.both)
  assert.match(v.both, /bundle-drift/)
  assert.match(v.both, /has no registry/)
})

test('verify: a missing bundle is a usage-shaped refusal, not a pass', () => {
  const dir = tree([alias()])
  const v = run(dir, ['verify', 'out/nope'])
  assert.equal(v.code, 2, v.both)
  assert.match(v.both, /does not exist/)
  const noArg = run(dir, ['verify'])
  assert.equal(noArg.code, 2)
  assert.match(noArg.both, /needs a bundle directory/)
})

test('verify: a flag it does not read is refused, and a custom --dir is honoured', () => {
  const dir = tree([alias()])
  assert.equal(bundle(dir).code, 0)
  const today = run(dir, ['verify', 'out/audit', '--today', '2026-01-01'])
  assert.equal(today.code, 2, 'the bundle\'s own date is the one it re-judges with')
  assert.match(today.both, /verify does not take --today/)

  // A tree whose receipts live somewhere else must still verify: the second run
  // has to read the same cache the bundle did, or it judges a different fixture
  // set and reports a difference the bundle never had.
  const { createHash } = require('node:crypto')
  const custom = tree([alias({ fixtures: [{ registry: 'npm', spec: 'left-pad@1.3.0' }] })])
  mkdirSync(join(custom, 'cache'), { recursive: true })
  writeFileSync(join(custom, 'cache', 'left-pad-1.3.0.tgz'), 'the artifact\n')
  const digest = createHash('sha256').update(readFileSync(join(custom, 'cache', 'left-pad-1.3.0.tgz'))).digest('hex')
  writeFileSync(join(custom, 'cache', 'receipt.json'), JSON.stringify({
    fixtures: { 'old-name:npm:left-pad@1.3.0': { file: 'cache/left-pad-1.3.0.tgz', sha256: digest, resolvedAt: '2026-12-22' } },
  }, null, 2))
  const built = run(custom, ['check', '--dir', 'cache', '--evidence', 'out/audit'])
  assert.equal(built.code, 0, built.both)
  const wrong = run(custom, ['verify', 'out/audit'])
  assert.equal(wrong.code, 1, wrong.both)
  assert.match(wrong.both, /bundle-rerun/)
  const right = run(custom, ['verify', 'out/audit', '--dir', 'cache'])
  assert.equal(right.code, 0, right.both)
})

test('verify: a report with no readable date cannot be reproduced, and says so', () => {
  const dir = tree([alias()])
  assert.equal(bundle(dir).code, 0)
  const { createHash } = require('node:crypto')
  const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex')
  const base = join(dir, 'out', 'audit')
  const report = JSON.parse(readFileSync(join(base, 'report.json'), 'utf8'))
  report.at = '2026-02-30'
  writeFileSync(join(base, 'report.json'), `${JSON.stringify(report, null, 2)}\n`)
  const manifest = JSON.parse(readFileSync(join(base, 'manifest.json'), 'utf8'))
  for (const f of manifest.files) f.sha256 = sha(join(base, f.name))
  manifest.generatedAt = '2026-02-30'
  writeFileSync(join(base, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  const sums = [...manifest.files.map((f) => f.name), 'manifest.json'].map((n) => `${sha(join(base, n))}  ${n}`)
  writeFileSync(join(base, 'SHA256SUMS'), `${sums.join('\n')}\n`)
  const v = run(dir, ['verify', 'out/audit'])
  assert.equal(v.code, 1, v.both)
  assert.match(v.both, /carries no readable date/)
})

test('verify: an incomplete bundle is judged, not reported as a bug in the tool', () => {
  // Removing `back.json` or `manifest.json` used to reach `readFileSync` or a
  // `.toString('utf8')` on nothing, and the top-level handler printed
  // "internal error" - an incomplete bundle read as a defect in the tool.
  for (const name of ['back.json', 'manifest.json', 'report.json']) {
    const dir = tree([alias()])
    assert.equal(bundle(dir).code, 0)
    rmSync(join(dir, 'out', 'audit', name))
    const v = run(dir, ['verify', 'out/audit'])
    assert.equal(v.code, 1, `${name}: ${v.both}`)
    assert.doesNotMatch(v.both, /internal error|Cannot read properties/, name)
    assert.match(v.both, new RegExp(`bundle-missing: ${name.replace('.', '\\.')}: the bundle does not carry this file`), name)
  }
  const noSums = tree([alias()])
  assert.equal(bundle(noSums).code, 0)
  rmSync(join(noSums, 'out', 'audit', 'SHA256SUMS'))
  const v = run(noSums, ['verify', 'out/audit'])
  assert.equal(v.code, 1)
  assert.match(v.both, /bundle-missing: SHA256SUMS: the bundle does not carry this file/)
})

test('verify: a bundle whose tree moved past its version is refused, not celebrated', () => {
  // Cut at 1.0.0 where the entry sits inside its `until`. The tree then goes to
  // 3.0.0, past it: `check` reds, and `verify` reproduced its own 0-finding
  // report and printed "digests agree, report reproduced" - a green receipt about
  // a tree that no longer exists.
  const dir = tree([alias()])
  assert.equal(bundle(dir).code, 0)
  const report = JSON.parse(readFileSync(join(dir, 'out', 'audit', 'report.json'), 'utf8'))
  assert.equal(report.versionFrom, 'package.json', 'the manifest supplied the version, so verify may judge it')
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'fixture', version: '3.0.0' }, null, 2))
  const stale = run(dir, ['verify', 'out/audit'])
  assert.notEqual(stale.code, 0, stale.both)
  assert.match(stale.both, /bundle-drift: package\.json: this bundle audits fixture at 1\.0\.0, the tree is at 3\.0\.0/)
  assert.match(stale.both, /pass --version 1\.0\.0 to re-judge the recorded question/)
  const today = run(dir, ['check'])
  assert.equal(today.code, 1, 'the tree really is failing, which is what the receipt hid')
  assert.match(today.both, /until 2\.0\.0 passed \(at 3\.0\.0\)/)
  // The recorded question is still askable, on purpose and out loud.
  const again = run(dir, ['verify', 'out/audit', '--version', '1.0.0'])
  assert.equal(again.code, 0, again.both)
  assert.match(again.both, /report reproduced \(0 finding\(s\)/)
})

test('verify: a version the caller asserted is the caller\'s, not the manifest\'s', () => {
  // A bundle cut with `--version 2.0.0` over a manifest that says 1.0.0: the
  // manifest never spoke for that bundle, so moving it is not drift.
  const dir = tree([alias()])
  const cut = run(dir, ['check', '--version', '2.0.0', '--evidence', 'out/audit'])
  assert.equal(cut.code, 1, cut.both)
  const report = JSON.parse(readFileSync(join(dir, 'out', 'audit', 'report.json'), 'utf8'))
  assert.equal(report.versionFrom, 'flag')
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'fixture', version: '1.5.0' }, null, 2))
  const v = run(dir, ['verify', 'out/audit'])
  assert.equal(v.code, 0, v.both)
})
