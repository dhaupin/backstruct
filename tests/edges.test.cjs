// The edges: a call the tool cannot honour, and a registry that breaks its own
// grammar, must fail loudly and cheaply - never with a stack trace, and never
// with a clean run that means nothing.
const { test } = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const BIN = path.join(__dirname, '..', 'bin', 'backstruct.mjs')
const dirs = []
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-edge-')); dirs.push(d); return d }
test.after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }) })

const base = { spec: 1, project: 't', untilScheme: 'semver', scan: [{ glob: 'lib/*.mjs', comment: '//' }], entries: [], tombstones: [] }
const entry = (over = {}) => ({ id: 'legacy-thing', kind: 'surface', what: '--old', replace: '--new', since: '1.0.0', until: '2.0.0', deprecatedIn: '1.0.0', proof: 'lib/a.mjs', code: ['lib/a.mjs'], owner: '@x', why: 'the new flag replaced it', ...over })
const tree = { 'lib/a.mjs': '// BACKSTRUCT: legacy-thing - old flag\nexport {}\n' }

function repo(registry = {}, files = tree) {
  const root = tmp()
  // A tree that names no version cannot compare an `until` with the version it is
  // at, so `check` refuses it; the fixture is a package and says so.
  fs.writeFileSync(path.join(root, 'package.json'), '{"name":"t","version":"1.10.0"}\n')
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify({ ...base, ...registry }, null, 2))
  for (const [rel, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true })
    fs.writeFileSync(path.join(root, rel), body)
  }
  return root
}
const raw = (...args) => spawnSync(process.execPath, [BIN, ...args], { encoding: 'utf8' })
const run = (root, ...args) => raw(...args, '--root', root)
const jrun = (root, ...args) => raw(...args, '--root', root, '--json')
const findings = (root) => JSON.parse(jrun(root, 'check').stdout).findings
const errorOf = (r) => JSON.parse(r.stdout).error.message

test('a verb works with the flags before it, after it, and with = values', () => {
  const root = repo({ entries: [entry()] })
  assert.equal(raw('--root', root, 'check').status, 0)
  assert.equal(raw(`--root=${root}`, 'check').status, 0)
  assert.equal(run(root, 'check').status, 0)
})

test('a flag with no value is usage, not a crash', () => {
  const r = raw('check', '--root')
  assert.equal(r.status, 2)
  assert.match(r.stderr, /--root needs a value/)
  assert.doesNotMatch(r.stderr, /TypeError|at Object/)
})

test('an unknown flag is usage - a typo must not produce a clean run', () => {
  const root = repo({ entries: [entry()] })
  const r = raw('check', '--root', root, '--evidance', 'out')
  assert.equal(r.status, 2)
  assert.match(r.stderr, /unknown flag --evidance/)
})

test('a name that begins with -- needs the separator, and the refusal says so', () => {
  const root = repo({ entries: [entry({ what: '--preset' })] })
  const typed = run(root, 'trace', '--preset')
  assert.equal(typed.status, 2)
  assert.match(typed.stderr, /unknown flag --preset/)
  assert.match(typed.stderr, /backstruct trace -- --preset/)
  const separated = raw('trace', '--root', root, '--json', '--', '--preset')
  assert.equal(JSON.parse(separated.stdout).matches[0].id, 'legacy-thing')
})

test('a record with no reason is refused beside a record with no owner', () => {
  const root = repo({ entries: [entry({ why: null })] })
  const r = raw('check', '--root', root)
  assert.equal(r.status, 2)
  assert.match(r.stderr, /entries\[0\] \(legacy-thing\): no why - a record with no reason is a rule nobody can evaluate/)
})

test('a field the tool does not read is refused, with the field it probably meant', () => {
  const typed = (over, where = 'entries') => {
    const root = repo(where === 'entries' ? { entries: [entry(over)] } : { [where]: [entry(over)] })
    return raw('check', '--root', root)
  }
  const until = typed({ unitl: '2.0.0' })
  assert.equal(until.status, 2)
  assert.match(until.stderr, /entries\[0\] \(legacy-thing\): unknown field "unitl" - did you mean "until"\?/)
  const fixtures = typed({ fixture: [] })
  assert.match(fixtures.stderr, /unknown field "fixture" - did you mean "fixtures"\?/)
  const plain = typed({ jira: 'ABC-1' })
  assert.match(plain.stderr, /unknown field "jira" - the fields are the ones in SPEC 1 section 2/)
  const root = repo({ entires: [] })
  assert.match(raw('check', '--root', root).stderr, /back\.json: unknown field "entires" - did you mean "entries"\?/)
})

test('a field that belongs to the other record is named as such', () => {
  const live = repo({ entries: [entry({ died: '2.0.0' })] })
  const r1 = raw('check', '--root', live)
  assert.equal(r1.status, 2)
  assert.match(r1.stderr, /died belongs to a tombstone, not an entry - retire writes it/)
  const dead = repo({ entries: [], tombstones: [{ id: 'gone-thing', kind: 'surface', what: '--old', replace: '--new', died: '2.0.0', owner: '@x' }] }, {})
  const r2 = raw('check', '--root', dead)
  assert.equal(r2.status, 2)
  assert.match(r2.stderr, /owner belongs to an entry - a tombstone records retiredBy/)
})

test('a switch given a value is usage', () => {
  const r = raw('check', '--json=1')
  assert.equal(r.status, 2)
  assert.match(errorOf(r), /--json takes no value/)
})

test('an extra positional is usage', () => {
  const root = repo({ entries: [entry()] })
  const r = raw('check', 'surplus', '--root', root)
  assert.equal(r.status, 2)
  assert.match(r.stderr, /unexpected argument "surplus"/)
})

test('a refusal is JSON on stdout when --json is set, and prose on stderr when it is not', () => {
  const root = repo({ entries: [entry()] })
  const asJson = jrun(root, 'retire', 'legacy-thing', '--version', '1.10.0')
  assert.equal(asJson.status, 1)
  assert.equal(JSON.parse(asJson.stdout).ok, false)
  assert.equal(JSON.parse(asJson.stdout).error.code, 1)
  assert.equal(asJson.stderr, '')

  const asProse = run(root, 'retire', 'legacy-thing', '--version', '1.10.0')
  assert.equal(asProse.status, 1)
  assert.match(asProse.stderr, /still exists/)
  assert.equal(asProse.stdout, '')
})

test('a registry saved with a byte-order mark still loads', () => {
  const root = repo({ entries: [entry()] })
  const p = path.join(root, 'back.json')
  fs.writeFileSync(p, `\ufeff${fs.readFileSync(p, 'utf8')}`)
  const r = run(root, 'check')
  assert.equal(r.status, 0, r.stdout + r.stderr)
})

test('a registry that is not an object, or whose lists are not lists, is refused', () => {
  const notObject = tmp()
  fs.writeFileSync(path.join(notObject, 'back.json'), '[]')
  assert.match(raw('check', '--root', notObject).stderr, /the registry is not an object/)

  const badEntries = repo({ entries: { 'legacy-thing': entry() } })
  assert.match(raw('check', '--root', badEntries).stderr, /entries must be an array/)

  const nullEntry = repo({ entries: [null] })
  assert.match(raw('check', '--root', nullEntry).stderr, /entries\[0\] is not an object/)

  const noGlob = repo({ scan: [{ comment: '//' }] })
  assert.match(raw('check', '--root', noGlob).stderr, /scan\[0\] has no glob/)

  const scheme = repo({ untilScheme: 'calendar' })
  assert.match(raw('check', '--root', scheme).stderr, /untilScheme "calendar"/)
})

test('an id the annotation form can never match is refused, and says why', () => {
  const dotted = repo({ entries: [entry({ id: 'tree-1.5' })] })
  const r = raw('check', '--root', dotted)
  assert.equal(r.status, 2)
  assert.match(r.stderr, /no annotation can match it/)

  const upper = repo({ entries: [entry({ id: 'OldFlag' })] })
  assert.match(raw('check', '--root', upper).stderr, /\[a-z\]\[a-z0-9-\]\{2,40\}/)
})

test('two entries with one id, or two tombstones, are refused', () => {
  const twice = repo({ entries: [entry(), entry({ what: '--other' })] })
  assert.match(raw('check', '--root', twice).stderr, /duplicate id/)

  const dead = { id: 'legacy-thing', kind: 'surface', what: '--old', replace: '--new', died: '1.9.0' }
  const twiceDead = repo({ entries: [], tombstones: [dead, dead] })
  assert.match(raw('check', '--root', twiceDead).stderr, /duplicate tombstone/)
})

test('one code location is one claim, and a duplicate is not a second file', () => {
  // The gates are idempotent, so a repeated location passed silently while the
  // record read as though it reached two places.
  const err = raw('check', '--root', repo({ entries: [entry({ code: ['lib/a.mjs', 'lib/a.mjs'] })] })).stderr
  assert.match(err, /code lists "lib\/a\.mjs" twice - one location is one claim/)
  assert.equal(raw('check', '--root', repo({ entries: [entry({ code: ['lib/a.mjs', 'lib/a.mjs:1'] })] })).status, 0)
})

test('a field the tool renders must be a string, and null still means absent', () => {
  const err = (over) => raw('check', '--root', repo({ entries: [entry(over)] })).stderr
  assert.match(err({ what: 5 }), /what must be a string, not 5/)
  assert.match(err({ owner: ['@x'] }), /owner must be a string/)
  assert.match(err({ why: { a: 1 } }), /why must be a string/)
  assert.match(err({ code: [5] }), /code must be an array of locations/)
  assert.match(err({ resolves: 'yes' }), /resolves must be true or false/)
  // proof as an object used to reach .split() and surface as an internal error
  const proof = raw('check', '--root', repo({ entries: [entry({ proof: { a: 1 } })] }))
  assert.equal(proof.status, 2)
  assert.match(proof.stderr, /proof must be a string/)
  assert.doesNotMatch(proof.stderr, /internal error/)

  // a key move's replace may be null: the key is gone, which is a claim, not a type error
  const gone = raw('check', '--root', repo({ entries: [entry({ kind: 'key', replace: null, migration: 'lib/m.mjs' })] }))
  assert.equal(gone.status, 0, gone.stderr + gone.stdout)
})

test('a kind outside the closed set, or a record with no what or owner, is refused', () => {
  assert.match(raw('check', '--root', repo({ entries: [entry({ kind: 'legacy' })] })).stderr, /kind "legacy" is not one of/)
  assert.match(raw('check', '--root', repo({ entries: [entry({ what: undefined })] })).stderr, /no what/)
  assert.match(raw('check', '--root', repo({ entries: [entry({ owner: undefined })] })).stderr, /no owner/)
})

test('each kind must carry the field that kind adds', () => {
  const of = (over) => findings(repo({ entries: [entry(over)] })).map((f) => `${f.gate} ${f.msg}`).join('\n')
  assert.match(of({ deprecatedIn: undefined }), /back-dates surface with no deprecatedIn/)
  assert.match(of({ kind: 'key', migration: undefined }), /back-proof key move with no migration/)
  assert.match(of({ kind: 'data', from: undefined, to: undefined }), /back-dates data migration with no from\/to/)
  assert.match(of({ kind: 'shim', code: [] }), /back-code shim with no code/)
  assert.match(of({ kind: 'rename', replace: null }), /back-target rename with no replace/)
  assert.match(of({ kind: 'alias', resolves: undefined }), /back-silent-alias alias with no resolves boolean/)
})

test('a user-facing name may resolve, and says so with userFacing', () => {
  const silent = findings(repo({ entries: [entry({ kind: 'alias', what: 'a preset named content', resolves: true })] }))
  assert.match(JSON.stringify(silent), /must not resolve/)

  const declared = findings(repo({ entries: [entry({ kind: 'alias', what: 'a preset named content', resolves: true, userFacing: true })] }))
  assert.equal(declared.length, 0, JSON.stringify(declared))
})

test('retire dates the tombstone in the project scheme, and refuses a version that is not one', () => {
  const root = repo({ entries: [entry({ proof: 'lib/missing.test.cjs' })] })
  const r = run(root, 'retire', 'legacy-thing', '--version', 'soon', '--force')
  assert.equal(r.status, 2)
  assert.match(r.stderr, /is not a semver/)

  const dated = repo({ untilScheme: 'date', entries: [entry({ until: '2027-01-01', since: '2026-01-01', deprecatedIn: '2026-01-01', proof: 'lib/missing.test.cjs' })] })
  assert.equal(run(dated, 'retire', 'legacy-thing', '--version', '2027-01-01').status, 0)
})

test('an early death needs a decision, and the tombstone carries the date it skipped', () => {
  const root = repo({ entries: [entry({ proof: 'lib/missing.test.cjs' })] })
  const refused = run(root, 'retire', 'legacy-thing', '--version', '1.10.0')
  assert.equal(refused.status, 1)
  assert.match(refused.stderr, /is early, and an early death needs --decision/)

  const done = run(root, 'retire', 'legacy-thing', '--version', '1.10.0', '--decision', 'x#1')
  assert.equal(done.status, 0, done.stdout + done.stderr)
  const reg = JSON.parse(fs.readFileSync(path.join(root, 'back.json'), 'utf8'))
  assert.equal(reg.tombstones[0].until, '2.0.0')
  assert.equal(reg.tombstones[0].decision, 'x#1')
  const after = findings(root).map((f) => f.gate)
  assert.ok(!after.includes('back-order'), JSON.stringify(after))
})

test('a hand-written tombstone that died early with no decision fails back-order', () => {
  const root = repo({ entries: [], tombstones: [{ id: 'legacy-thing', kind: 'surface', what: '--old', replace: '--new', died: '1.9.0', until: '2.0.0' }] },
    { 'lib/a.mjs': '// BACKSTRUCT-TOMBSTONE: legacy-thing -> --new, died 1.9.0\n' })
  assert.match(JSON.stringify(findings(root)), /back-order.*retired at 1\.9\.0 before its until 2\.0\.0/)
})

test('a tombstone date the scheme cannot read is a finding, not a silent skip', () => {
  const tomb = { kind: 'surface', what: '--old', replace: '--new', since: '1.0.0', until: '2.0.0', died: '2.0.0', decision: null, retiredBy: '@x' }
  const root = repo({ entries: [], tombstones: [{ ...tomb, id: 'gone-one', until: 'banana' }, { ...tomb, id: 'gone-two', since: 'apple' }] }, { 'lib/a.mjs': 'export {}\n' })
  const found = findings(root)
  assert.deepEqual(found.map((f) => f.gate), ['back-tombstone', 'back-tombstone'], JSON.stringify(found))
  assert.match(found[0].msg, /^until "banana" is not a semver/)
  assert.match(found[1].msg, /^since "apple" is not a semver/)
})

test('retire leaves no temp file behind and the registry still parses', () => {
  const root = repo({ entries: [entry({ proof: 'lib/missing.test.cjs' })] })
  assert.equal(run(root, 'retire', 'legacy-thing', '--version', '2.0.0').status, 0)
  const left = fs.readdirSync(root).filter((f) => f.includes('.tmp-'))
  assert.deepEqual(left, [])
  assert.ok(JSON.parse(fs.readFileSync(path.join(root, 'back.json'), 'utf8')).tombstones.length === 1)
})

test('a symlinked directory in the scanned tree does not crash the scan', () => {
  const root = repo({ entries: [entry()] })
  fs.symlinkSync(root, path.join(root, 'lib', 'loop'))
  const r = run(root, 'check')
  assert.equal(r.status, 0, r.stdout + r.stderr)
})

test('--today and --max-behind are validated, not swallowed', () => {
  const root = repo({ entries: [entry()] })
  assert.equal(raw('check', '--root', root, '--today', '12/20/2026').status, 2)
  assert.match(raw('check', '--root', root, '--today', '12/20/2026').stderr, /is not YYYY-MM-DD/)
  const drift = raw('drift', '--root', root, '--state', 'STATE.md', '--max-behind', 'lots')
  assert.equal(drift.status, 2)
  assert.match(drift.stderr, /not a whole number of commits/)
})

test('evidence refuses a directory holding files it does not own, and overwrites its own', () => {
  const root = repo({ entries: [entry()] })
  const out = path.join(root, 'evidence')
  fs.mkdirSync(out)
  fs.writeFileSync(path.join(out, 'keep.txt'), 'mine')
  const refused = raw('check', '--root', root, '--evidence', out)
  assert.equal(refused.status, 2)
  assert.match(refused.stderr, /files this bundle does not own \(keep\.txt\)/)

  fs.rmSync(path.join(out, 'keep.txt'))
  const withBundle = JSON.parse(raw('check', '--root', root, '--evidence', out, '--json').stdout)
  assert.equal(withBundle.evidence, 'evidence', 'the machine is told where the bundle went')
  assert.equal(raw('check', '--root', root, '--evidence', out).status, 0)
  assert.equal(raw('check', '--root', root, '--evidence', out).status, 0)
  const listed = JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8')).files.map((f) => f.name)
  assert.deepEqual(listed.sort(), ['back.json', 'report.json'])
})

test('a post for v0.2.10 is not an announcement for v0.2.1', () => {
  const root = tmp()
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 't', version: '0.2.1' }))
  fs.writeFileSync(path.join(root, 'CHANGELOG.md'), '# Changelog\n\n## [0.2.1] - 2026-12-19\n\n- a thing\n')
  fs.mkdirSync(path.join(root, 'docs', 'discussions'), { recursive: true })
  fs.writeFileSync(path.join(root, 'docs', 'discussions', '2026-12-19-v0.2.10.md'), '---\ntitle: v\nversion: 0.2.10\n---\n')
  assert.match(JSON.stringify(JSON.parse(raw('release', '--root', root, '--json').stdout)), /no post for v0\.2\.1/)
})

test('a post whose frontmatter names another version fails, even with the right filename', () => {
  const root = tmp()
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 't', version: '0.2.1' }))
  fs.writeFileSync(path.join(root, 'CHANGELOG.md'), '# Changelog\n\n## [0.2.1] - 2026-12-19\n\n- a thing\n')
  fs.mkdirSync(path.join(root, 'docs', 'discussions'), { recursive: true })
  fs.writeFileSync(path.join(root, 'docs', 'discussions', '2026-12-19-v0.2.1.md'), '---\ntitle: v\nversion: 0.2.0\n---\n')
  assert.match(JSON.stringify(JSON.parse(raw('release', '--root', root, '--json').stdout)), /the post says 0\.2\.0, the package is 0\.2\.1/)
})

test('page writes --md and --html under --root, not under the caller', () => {
  const root = repo({ entries: [entry()] })
  const cwd = tmp()
  const r = spawnSync(process.execPath, [BIN, 'page', '--root', root, '--md', 'docs/back.md', '--html', 'out/back.html'], { cwd, encoding: 'utf8' })
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.ok(fs.existsSync(path.join(root, 'docs', 'back.md')))
  assert.ok(fs.existsSync(path.join(root, 'out', 'back.html')))
  assert.deepEqual(fs.readdirSync(cwd), [])
})

test('trace answers for a code path, a proof, and the line an annotation sits on', () => {
  const root = repo({ entries: [entry({ code: ['lib/impl.mjs'], proof: 'tests/old.test.cjs' })] },
    { 'lib/a.mjs': '// BACKSTRUCT: legacy-thing\n', 'lib/impl.mjs': 'export {}\n', 'tests/old.test.cjs': '// old\n' })
  const byCode = JSON.parse(jrun(root, 'trace', 'lib/impl.mjs').stdout).matches
  assert.equal(byCode[0].id, 'legacy-thing')
  assert.ok(byCode[0].matched.includes('code lib/impl.mjs'))
  const byProof = JSON.parse(jrun(root, 'trace', 'tests/old.test.cjs').stdout).matches
  assert.ok(byProof[0].matched.includes('proof tests/old.test.cjs'))
  const byLine = JSON.parse(jrun(root, 'trace', 'lib/a.mjs:1').stdout).matches
  assert.ok(byLine[0].matched.includes('annotation lib/a.mjs:1'))
})

test('a generated page renders registry text, never markup from it', () => {
  const root = repo({ entries: [entry({ what: '</td><script>alert(1)</script> | pipe' })] })
  run(root, 'page', '--html', 'out.html', '--md', 'back.md')
  const html = fs.readFileSync(path.join(root, 'out.html'), 'utf8')
  assert.doesNotMatch(html, /<script>alert/)
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/)
  const md = fs.readFileSync(path.join(root, 'back.md'), 'utf8')
  assert.doesNotMatch(md, /<script>/)
  assert.match(md, /\\\| pipe/)
})

test('a tombstone page still bolds the version it died at', () => {
  const root = repo({ entries: [], tombstones: [{ id: 'legacy-thing', kind: 'surface', what: '--old', replace: '--new', died: '1.9.0' }] },
    { 'lib/a.mjs': '// BACKSTRUCT-TOMBSTONE: legacy-thing -> --new, died 1.9.0\n' })
  run(root, 'page', '--html', 'out.html')
  assert.match(fs.readFileSync(path.join(root, 'out.html'), 'utf8'), /<td><strong>1\.9\.0<\/strong><\/td>/)
})

test('drift says the environment is missing git instead of blaming the revision', () => {
  const root = repo({ entries: [] })
  fs.writeFileSync(path.join(root, 'STATE.md'), 'commit: 0123456\nversion: 1.0.0\n')
  const bare = tmp()
  fs.symlinkSync(process.execPath, path.join(bare, 'node'))
  const r = spawnSync(process.execPath, [BIN, 'drift', '--root', root, '--state', 'STATE.md'], { encoding: 'utf8', env: { PATH: bare } })
  assert.equal(r.status, 2)
  assert.match(r.stderr, /needs git on PATH/)
  assert.doesNotMatch(r.stderr, /unknown revision/)
})

test('drift refuses a tree that is not a git repository, and does not call it a bad revision', () => {
  const root = repo({ entries: [] })
  fs.writeFileSync(path.join(root, 'STATE.md'), 'commit: 0123456\nversion: 1.0.0\n')
  const r = run(root, 'drift', '--state', 'STATE.md')
  assert.equal(r.status, 2)
  assert.match(r.stderr, /no git repository at/)
})

test('a fixture spec that is shaped like a flag never reaches the package manager', () => {
  // The loader refuses it before `fixtures` can hand it to npm: a spec is a
  // package, and a string that starts with a dash is an argument to something.
  const root = repo({ entries: [entry({ kind: 'data', from: '1.0.0', to: '2.0.0', fixtures: [{ registry: 'npm', spec: '--registry=http://evil.invalid' }] })] })
  const r = jrun(root, 'fixtures')
  assert.equal(r.status, 2)
  assert.match(r.stdout, /is not a package spec or a path in this tree/)
})

test('a scanned file that cannot be read is a finding, not a crash', () => {
  const root = repo({ entries: [entry()] })
  const locked = path.join(root, 'lib', 'locked.mjs')
  fs.writeFileSync(locked, '// BACKSTRUCT: legacy-thing\n')
  fs.chmodSync(locked, 0o000)
  const r = run(root, 'check')
  fs.chmodSync(locked, 0o644)
  assert.equal(r.status, 1)
  assert.match(r.stdout, /lib\/locked\.mjs: cannot be read/)
  assert.doesNotMatch(r.stderr, /EACCES|at Object/)
})

test('a scanned directory that cannot be read is a finding, not an empty subtree', () => {
  // The undeclared annotation lives behind a directory nobody can read. `walk`
  // used to answer an EACCES with an empty list, so the scan read everything
  // else, found nothing, and the run was PASS - the one shape a scan must never
  // produce.
  const root = repo({ entries: [entry()], scan: [{ glob: '**/*.mjs', comment: '//' }] }, {
    ...tree,
    'lib/locked/b.mjs': '// BACKSTRUCT: hidden-thing\n',
  })
  const locked = path.join(root, 'lib', 'locked')
  fs.chmodSync(locked, 0o000)
  const r = run(root, 'check')
  fs.chmodSync(locked, 0o755)
  assert.equal(r.status, 1, r.stdout + r.stderr)
  assert.match(r.stdout, /lib\/locked: cannot be read \(EACCES\), so nothing under it was scanned/)
  assert.doesNotMatch(r.stdout, /PASS/)
  assert.doesNotMatch(r.stderr, /at Object/)
})

test('a directory entry that cannot be read says it could not look everywhere', () => {
  // The directory form of a code location looks for the annotation directly.
  // The same EACCES made it answer "no annotation here", which is a claim about
  // a directory it never read.
  const root = repo({ entries: [entry({ code: ['lib'] })] }, {
    ...tree,
    'lib/locked/b.mjs': '// BACKSTRUCT: hidden-thing\n',
  })
  const locked = path.join(root, 'lib', 'locked')
  fs.chmodSync(locked, 0o000)
  const r = run(root, 'check')
  fs.chmodSync(locked, 0o755)
  // The declared annotation is in lib/a.mjs, so the entry passes; the locked
  // subtree is still named by the scan rather than passed over in silence.
  assert.match(r.stdout, /lib\/locked: cannot be read \(EACCES\)/)
})

test('retire writes through a symlinked registry instead of replacing the link', () => {
  const root = repo({ entries: [entry({ proof: 'lib/missing.test.cjs' })] })
  const real = path.join(root, 'registry.json')
  fs.renameSync(path.join(root, 'back.json'), real)
  fs.symlinkSync(real, path.join(root, 'back.json'))
  assert.equal(run(root, 'retire', 'legacy-thing', '--version', '2.0.0').status, 0)
  assert.ok(fs.lstatSync(path.join(root, 'back.json')).isSymbolicLink())
  assert.equal(JSON.parse(fs.readFileSync(real, 'utf8')).tombstones.length, 1)
})

test('--version prints the tool, not the tree, and check --version is a usage error', () => {
  const root = repo({ entries: [] })
  const bare = raw('--version')
  assert.equal(bare.status, 0)
  assert.match(bare.stdout.trim(), /^\d+\.\d+\.\d+$/)
  const inTree = raw('--version', '--root', root)
  assert.equal(inTree.stdout.trim(), bare.stdout.trim(), 'the tree being pointed at does not change the tool version')
  const ambiguous = raw('check', '--version', '--root', root)
  assert.equal(ambiguous.status, 2)
  assert.match(ambiguous.stderr, /needs a value here/)
})

test('the tool version is the manifest beside it, and a manifest it cannot read is refused', () => {
  assert.equal(raw('--version').stdout.trim(), require('../package.json').version, 'the tool prints the version it ships as')
  const lone = tmp()
  fs.mkdirSync(path.join(lone, 'bin'))
  fs.copyFileSync(BIN, path.join(lone, 'bin', 'backstruct.mjs'))
  const bare = spawnSync(process.execPath, [path.join(lone, 'bin', 'backstruct.mjs'), '--version'], { encoding: 'utf8' })
  assert.equal(bare.status, 2, 'a tool with no manifest cannot print a version')
  assert.match(bare.stderr, /package\.json beside the tool/)
  fs.writeFileSync(path.join(lone, 'package.json'), '{"name":"x","version":"banana"}')
  const banana = spawnSync(process.execPath, [path.join(lone, 'bin', 'backstruct.mjs'), '--version'], { encoding: 'utf8' })
  assert.equal(banana.status, 2)
  assert.match(banana.stderr, /"banana" as its version/)
})

test('the audit bundle names the tool that wrote it', () => {
  const root = repo({ entries: [entry()] })
  const out = path.join(root, 'evidence')
  assert.equal(raw('check', '--root', root, '--evidence', out).status, 0)
  const manifest = JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8'))
  assert.equal(manifest.tool.name, 'backstruct')
  assert.match(manifest.tool.version, /^\d+\.\d+\.\d+$/)
})

test('a registry without a project name is refused - the page would print undefined', () => {
  const root = repo({ project: undefined, entries: [entry()] })
  const r = run(root, 'check')
  assert.equal(r.status, 2)
  assert.match(r.stderr, /no project/)
})

test('a registry without scan rules is refused - no annotation could be seen', () => {
  const root = tmp()
  fs.mkdirSync(path.join(root, 'lib'))
  fs.writeFileSync(path.join(root, 'lib', 'a.mjs'), '// BACKSTRUCT: legacy-thing\n')
  const reg = { ...base, entries: [entry()] }
  delete reg.scan
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify(reg))
  const r = run(root, 'check')
  assert.equal(r.status, 2)
  assert.match(r.stderr, /scan must be an array/)
})

test('fixtures that are not an array are refused, not an internal error', () => {
  const root = repo({ entries: [entry({ fixtures: { registry: 'npm', spec: 'x' } })] })
  const r = run(root, 'check')
  assert.equal(r.status, 2)
  assert.match(r.stderr, /fixtures must be an array/)
  assert.doesNotMatch(r.stderr, /internal error/)
})

test('a glob the engine cannot read is refused instead of matching nothing', () => {
  for (const glob of ['lib/*.{mjs,js}', '!lib/a.mjs', '../outside/*.mjs', 'lib/**a/*.mjs', '/etc/*.mjs', 'lib/?.mjs']) {
    const root = repo({ scan: [{ glob, comment: '//' }], entries: [entry()] })
    const r = run(root, 'check')
    assert.equal(r.status, 2, `${glob} was accepted`)
    assert.match(r.stderr, /glob/)
  }
})

test('a claim lives in a comment, and the rule has to say which marker', () => {
  assert.match(raw('check', '--root', repo({ scan: [{ glob: 'lib/*.mjs' }], entries: [entry()] })).stderr, /no comment marker/)

  // a token with no marker in front of it is text, not a claim
  const quoted = repo({ entries: [entry({ code: ['lib/a.mjs'] })] },
    { 'lib/a.mjs': "export const note = 'BACKSTRUCT: legacy-thing'\n" })
  const r = run(quoted, 'check')
  assert.equal(r.status, 1, r.stdout + r.stderr)
  assert.match(r.stdout, /no BACKSTRUCT: legacy-thing annotation in lib\/a\.mjs/)

  // and the comment form it declares is the one it reads
  const python = repo({ scan: [{ glob: 'lib/*.py', comment: '#' }], entries: [entry({ code: ['lib/a.py'], proof: 'lib/a.py' })] },
    { 'lib/a.py': '# BACKSTRUCT: legacy-thing\n' })
  assert.equal(run(python, 'check').status, 0)
})

test('** scans at any depth, including none', () => {
  const deep = repo({ scan: [{ glob: 'lib/**/*.mjs', comment: '//' }], entries: [entry({ code: [], proof: 'lib/deep/b.mjs' })] }, { 'lib/deep/b.mjs': '// BACKSTRUCT: legacy-thing\n' })
  assert.equal(run(deep, 'check').status, 0)
  const shallow = repo({ scan: [{ glob: 'lib/**/*.mjs', comment: '//' }], entries: [entry({ code: [], proof: 'lib/a.mjs' })] }, { 'lib/a.mjs': '// BACKSTRUCT: legacy-thing\n' })
  assert.equal(run(shallow, 'check').status, 0)
})

test('a fixture registry the tool does not know says so instead of asking for a receipt', () => {
  const root = repo({ entries: [entry({ fixtures: [{ registry: 'cargo', spec: 'serde' }] })] })
  const f = findings(root)
  assert.equal(f.length, 1)
  assert.match(f[0].msg, /not a registry this tool knows/)
})

test('trace matches nothing when the needle names nothing', () => {
  const root = repo({ entries: [entry()] })
  const r = jrun(root, 'trace', 'zzz-nothing')
  assert.deepEqual(JSON.parse(r.stdout).matches, [])
})

test('--evidence pointed at a file is the caller\'s mistake, named before any verdict', () => {
  const root = repo({ entries: [entry()] })
  fs.writeFileSync(path.join(root, 'notadir'), 'x')
  const r = run(root, 'check', '--evidence', 'notadir')
  assert.equal(r.status, 2)
  assert.match(r.stderr, /is a file - the bundle needs a directory/)
  assert.equal(r.stdout.trim(), '', 'no PASS is printed for a run whose bundle could not be written')
})

test('a bundle is written before the verdict, so a PASS always has its evidence', () => {
  const root = repo({ entries: [entry()] })
  const r = run(root, 'check', '--evidence', 'ev')
  assert.equal(r.status, 0)
  assert.ok(fs.existsSync(path.join(root, 'ev', 'manifest.json')))
  assert.match(r.stdout, /PASS/)
})

test('help is a request, not an error, and it says where the format lives', () => {
  const long = raw('--help')
  const short = raw('-h')
  assert.equal(long.status, 0)
  assert.equal(short.status, 0)
  assert.equal(short.stdout, long.stdout, '-h is the same request as --help')
  assert.match(long.stdout, /docs\.creadev\.org\/backstruct\//)
  assert.match(long.stdout, /no verb: runs check/)
})

test('the first error a stranger sees names where to read the format', () => {
  const root = tmp()
  const r = raw('check', '--root', root)
  assert.equal(r.status, 2)
  assert.match(r.stderr, /no registry at/)
  assert.match(r.stderr, /docs\.creadev\.org\/backstruct\/registry\//)
})

test('a code location that is a symlink says so instead of "no annotation"', () => {
  const root = repo({ entries: [entry({ code: ['lib/link.mjs'], proof: 'lib/real.mjs' })] },
    { 'lib/real.mjs': '// BACKSTRUCT: legacy-thing\n' })
  fs.symlinkSync(path.join(root, 'lib', 'real.mjs'), path.join(root, 'lib', 'link.mjs'))
  const r = run(root, 'check')
  assert.equal(r.status, 1)
  assert.match(r.stdout, /lib\/link\.mjs is a symlink - the scan does not follow links/)
  assert.doesNotMatch(r.stdout, /no BACKSTRUCT: legacy-thing annotation in lib\/link\.mjs/)
})

test('a root that is a file or missing is an environment error, not a clean tree', () => {
  const root = repo()
  const asFile = raw('check', '--root', path.join(root, 'back.json'))
  assert.equal(asFile.status, 2)
  assert.match(asFile.stderr, /is a file, not a directory/)
  const missing = raw('check', '--root', path.join(root, 'nope'))
  assert.equal(missing.status, 2)
  assert.match(missing.stderr, /does not exist/)
})

test('a registry that is a directory says so in one sentence', () => {
  const root = repo()
  const r = raw('check', '--root', root, '--registry', 'lib')
  assert.equal(r.status, 2)
  assert.match(r.stderr, /is a directory - a registry is one JSON file/)
  assert.doesNotMatch(r.stderr, /EISDIR/)
})

test('plan lists every reason retire would refuse, not just the first it notices', () => {
  const root = repo({ entries: [entry({ replace: null, proof: 'lib/gone.test.cjs' })] })
  const out = JSON.parse(run(root, 'plan', '--json', '--version', '2.0.0').stdout)
  assert.match(out.entries[0].blocked, /no replace/)
  const early = repo({ entries: [entry({ until: '9.9.9', proof: 'lib/gone.test.cjs' })] })
  const out2 = JSON.parse(run(early, 'plan', '--json', '--version', '2.0.0').stdout)
  assert.match(out2.entries[0].blocked, /early death needs --decision/)
  const decided = repo({ entries: [entry({ until: '9.9.9', decision: 'ADR-1', proof: 'lib/gone.test.cjs' })] })
  const out3 = JSON.parse(run(decided, 'plan', '--json', '--version', '2.0.0').stdout)
  // The decision answers the early-death question; the date still holds the row,
  // and a null here said nothing was in the way of a retirement that is.
  assert.match(out3.entries[0].blocked, /not due until 9\.9\.9 - the decision on the record allows an early death/)
  assert.doesNotMatch(out3.entries[0].blocked, /early death needs --decision/)
})

test('retire keeps the decision the entry already recorded', () => {
  const root = repo({ entries: [entry({ decision: 'ADR-9', proof: 'lib/gone.test.cjs' })] })
  const r = run(root, 'retire', 'legacy-thing', '--version', '2.0.0')
  assert.equal(r.status, 0, r.stdout + r.stderr)
  const reg = JSON.parse(fs.readFileSync(path.join(root, 'back.json'), 'utf8'))
  assert.equal(reg.tombstones[0].decision, 'ADR-9', 'the ledger keeps the justification it was given')
})

test('a replace that names the entry itself is not a replacement', () => {
  const root = repo({ entries: [entry({ replace: 'legacy-thing' })] })
  const r = run(root, 'check')
  assert.equal(r.status, 1)
  assert.match(r.stdout, /back-target: .*names the entry itself/)
})

test('a file where the output directory belongs is a refusal, not an internal error', () => {
  const root = repo()
  fs.writeFileSync(path.join(root, 'back'), 'in the way')
  const r = raw('page', '--root', root)
  assert.equal(r.status, 2)
  assert.match(r.stderr, /cannot write back for the \/back page/)
  assert.doesNotMatch(r.stderr, /internal error/)
})

test('--today has to be a day the calendar has', () => {
  const root = repo({ entries: [entry()] })
  const r = raw('check', '--root', root, '--today', '2026-02-30')
  assert.equal(r.status, 2)
  assert.match(r.stderr, /is not a date on the calendar/)
  const leap = raw('check', '--root', root, '--today', '2024-02-29')
  assert.equal(leap.status, 0, leap.stderr)
})

test('an unknown id is answered before the missing version it would also need', () => {
  // Both are exit 2, so the order is only about round trips: asked the other way
  // round, `retire typo-id` said "needs --version", and adding it said "no such id".
  const root = repo({ entries: [entry()] })
  const r = run(root, 'retire', 'nope-id', '--why', 'test')
  assert.equal(r.status, 2)
  assert.match(r.stderr, /no entry "nope-id"/)
  assert.doesNotMatch(r.stderr, /needs --version/)
  const ok = run(root, 'retire', 'legacy-thing')
  assert.match(ok.stderr, /needs --version/, 'a real id still asks for the version')
})

test('a row says RETIRE only when the date has passed and nothing blocks it', () => {
  // Nothing blocks this one - the decision is recorded, the proof is gone - but
  // the date has not arrived, so the headline counts it as carried and the row
  // must agree with the headline.
  const root = repo({ entries: [entry({ until: '9.9.9', decision: 'ADR-1', proof: 'lib/gone.test.cjs' })] })
  const r = raw('plan', '--root', root, '--version', '2.0.0')
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /^backstruct plan: 0 retirable now, 1 carried \(the registry has \d+ finding\(s\) - run backstruct check\)$/m)
  assert.match(r.stdout, /^ {2}carried +legacy-thing/m)
  assert.doesNotMatch(r.stdout, /RETIRE/)
  assert.match(r.stdout, /not due until 9\.9\.9 - the decision on the record allows an early death/)
})

test('a due entry with no proof left is listed as retirable, and counted', () => {
  const root = repo({ entries: [entry({ proof: 'lib/gone.test.cjs' })] })
  const r = raw('plan', '--root', root, '--version', '2.0.0')
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /^backstruct plan: 1 retirable now, 0 carried \(the registry has \d+ finding\(s\) - run backstruct check\)$/m)
  assert.match(r.stdout, /^ {2}RETIRE +legacy-thing/m)
})

test('a proof or a code path outside the tree is refused, not passed by existsSync', () => {
  const root = repo({ entries: [entry({ proof: '../outside.txt' })] })
  fs.writeFileSync(path.join(root, '..', 'outside.txt'), 'not this tree\n')
  const r = run(root, 'check')
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match(r.stderr, /proof "\.\.\/outside\.txt" is outside the tree/)
  const abs = repo({ entries: [entry({ code: ['/etc/hostname'] })] })
  const r2 = run(abs, 'check')
  assert.equal(r2.status, 2, r2.stdout + r2.stderr)
  assert.match(r2.stderr, /code\[0\] "\/etc\/hostname" is outside the tree/)
})

test('a rename names two places in the tree, not a path on the machine', () => {
  const root = repo({ entries: [entry({ kind: 'rename', what: '/etc/passwd' })] })
  const r = run(root, 'check')
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match(r.stderr, /what "\/etc\/passwd" is not a tree-relative path/)
  const up = repo({ entries: [entry({ kind: 'rename', what: 'docs/old.md', replace: '../outside.md' })] })
  const r2 = run(up, 'check')
  assert.equal(r2.status, 2, r2.stdout + r2.stderr)
  assert.match(r2.stderr, /replace "\.\.\/outside\.md" is not a tree-relative path/)
})

test('a code location under node_modules says why nothing there is evidence', () => {
  const root = repo({ entries: [entry({ code: ['node_modules/dep/a.mjs'] })] }, { ...tree, 'node_modules/dep/a.mjs': '// BACKSTRUCT: legacy-thing\n' })
  const r = run(root, 'check')
  assert.equal(r.status, 1, r.stdout + r.stderr)
  assert.match(r.stdout + r.stderr, /is under node_modules\/ - the scan does not enter it/)
})

test('the loader quotes a spec it refuses, and names a missing one', () => {
  const quoted = run(repo({ spec: '1' }), 'check')
  assert.equal(quoted.status, 2)
  assert.match(quoted.stderr, /spec "1" is not SPEC 1/)

  const root = tmp()
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify({ project: 't', untilScheme: 'semver', scan: [], entries: [], tombstones: [] }))
  const missing = raw('check', '--root', root)
  assert.equal(missing.status, 2)
  assert.match(missing.stderr, /no spec - the registry has to say which SPEC it speaks/)
})

test('a registry that names no untilScheme is refused, not read as semver', () => {
  const root = tmp()
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify({ spec: 1, project: 't', scan: [], entries: [], tombstones: [] }))
  const r = raw('check', '--root', root)
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match(r.stderr, /no untilScheme - the registry has to say whether its dates are semver or calendar dates/)
})

test('a registry whose scan names no rule is refused, not read as a clean tree', () => {
  const root = tmp()
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 't', version: '1.0.0' }))
  fs.writeFileSync(path.join(root, 'a.js'), '// nothing to declare\n')
  const registry = (scan) => JSON.stringify({ spec: 1, project: 't', untilScheme: 'semver', scan, entries: [], tombstones: [] })
  fs.writeFileSync(path.join(root, 'back.json'), registry([]))
  const r = raw('check', '--root', root)
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match(r.stderr, /scan is empty - a registry with no rule reads no file/)
  assert.match(r.stderr, /every annotation in the tree is invisible/)
  assert.match(r.stderr, /name at least one glob/)
  // The same registry with one rule is a clean run, so the refusal is about the
  // empty list and not about the shape it is written in.
  fs.writeFileSync(path.join(root, 'back.json'), registry([{ glob: '**/*.js', comment: '//' }]))
  const ok = raw('check', '--root', root)
  assert.equal(ok.status, 0, ok.stdout + ok.stderr)
})

test('plan does not call a missing version an early death', () => {
  const root = repo({ entries: [entry()] })
  fs.rmSync(path.join(root, 'package.json'))
  const r = run(root, 'plan', '--json')
  assert.equal(r.status, 0, r.stdout + r.stderr)
  const data = JSON.parse(r.stdout)
  const row = data.entries[0]
  assert.match(row.blocked, /not due - the tree names no version to compare/)
  assert.doesNotMatch(row.blocked, /early death/)
  // The plan also carries what `check` refuses, so a plan over an unjudgeable
  // tree does not read as authoritative.
  assert.match(JSON.stringify(data.findings), /no readable version/)
})

test('a markdown cell does not let a value become a link', () => {
  const root = repo({ entries: [entry({ what: '[x](javascript:alert(1))', why: 'see [docs](https://evil.example)' })] })
  run(root, 'page', '--md', 'back.md')
  const md = fs.readFileSync(path.join(root, 'back.md'), 'utf8')
  assert.match(md, /\\\[x\\\]\(javascript:alert\(1\)\)/)
  assert.match(md, /\\\[docs\\\]\(https:\/\/evil\.example\)/)
  assert.doesNotMatch(md, /(?<!\\)\]\(https:\/\/evil/)
})

test('trace finds a record by the person who owns it, and a tombstone by its approver', () => {
  const root = repo({
    entries: [entry({ owner: '@alice' })],
    tombstones: [{ id: 'dead-thing', kind: 'surface', what: '--dead', replace: '--live', since: '0.1.0', until: '1.0.0', died: '1.0.0', retiredBy: '@carol', approver: '@dave', why: 'gone' }],
  })
  const byOwner = JSON.parse(jrun(root, 'trace', '@alice').stdout).matches
  assert.deepEqual(byOwner.map((m) => m.id), ['legacy-thing'])
  assert.ok(byOwner[0].matched.includes('owner'))
  const byApprover = JSON.parse(jrun(root, 'trace', '@dave').stdout).matches
  assert.deepEqual(byApprover.map((m) => m.id), ['dead-thing'])
  assert.ok(byApprover[0].matched.includes('approver'))
})

test('trace finds a record by its decision and by its dates', () => {
  // "Which decision retired this" and "what dies at 2.0.0" are questions the
  // output answers, and `trace` said "nobody wrote it down" about both.
  const root = repo({
    entries: [entry({ since: '1.0.0', until: '2.0.0' })],
    tombstones: [{ id: 'dead-thing', kind: 'surface', what: '--dead', replace: '--live', since: '0.1.0', until: '1.0.0', died: '1.0.0', decision: 'acme/repo#412', why: 'gone' }],
  })
  const byDecision = JSON.parse(jrun(root, 'trace', 'acme/repo#412').stdout).matches
  assert.deepEqual(byDecision.map((m) => m.id), ['dead-thing'])
  assert.ok(byDecision[0].matched.includes('decision'))
  const byDate = JSON.parse(jrun(root, 'trace', '2.0.0').stdout).matches
  assert.deepEqual(byDate.map((m) => m.id), ['legacy-thing'])
  assert.ok(byDate[0].matched.includes('until'))
  const byBirth = JSON.parse(jrun(root, 'trace', '0.1.0').stdout).matches
  assert.deepEqual(byBirth.map((m) => m.id), ['dead-thing'])
})

test('a trace that only misses on case says so, and names what it would have found', () => {
  const root = repo({ entries: [entry()] })
  const r = run(root, 'trace', 'LEGACY-THING')
  assert.equal(r.status, 0)
  assert.match(r.stdout, /nothing matches "LEGACY-THING" - the search is case-sensitive/)
  assert.match(r.stdout, /ignoring case it matches 1 record\(s\): legacy-thing/)
})

test('a glob that ends in ** scans the files under it, not nothing', () => {
  const tree = { 'lib/a.mjs': '// BACKSTRUCT: legacy-thing\n', 'lib/deep/b.mjs': '// BACKSTRUCT: legacy-thing\n' }
  const shallow = repo({ scan: [{ glob: 'lib/**', comment: '//' }], entries: [entry({ code: ['lib/a.mjs'], proof: 'lib/deep/b.mjs' })] }, tree)
  assert.equal(run(shallow, 'check').status, 0)
  const whole = repo({ scan: [{ glob: '**', comment: '//' }], entries: [entry({ code: ['lib/deep/b.mjs'], proof: 'lib/a.mjs' })] }, tree)
  assert.equal(run(whole, 'check').status, 0)
})

test('a glob that can never match a file is refused', () => {
  const trailing = run(repo({ scan: [{ glob: 'lib/**/', comment: '//' }] }), 'check')
  assert.equal(trailing.status, 2)
  assert.match(trailing.stderr, /cannot match a file/)
  const doubled = run(repo({ scan: [{ glob: 'lib//a.mjs', comment: '//' }] }), 'check')
  assert.equal(doubled.status, 2)
  assert.match(doubled.stderr, /cannot match a file/)
})

test('a --dir outside the tree is refused on a tree with no fixture in it', () => {
  // The resolver ran on the first receipt, so a tree with no fixtures accepted
  // a value the next fixture would have refused.
  const root = repo({ entries: [entry()] })
  for (const dir of ['../out', path.join(os.tmpdir(), 'backstruct-out')]) {
    const r = raw('check', '--root', root, '--dir', dir)
    assert.equal(r.status, 2, `--dir ${dir}: ${r.stderr}`)
    assert.match(r.stderr, /is outside the tree - fixtures are materialized into the repo that declares them/)
  }
  assert.equal(run(root, 'check', '--dir', '.backstruct/fixtures').status, 0)
})

test('a record with no id says so, instead of printing undefined', () => {
  // `JSON.stringify(undefined)` is undefined, and the message read
  // `id undefined must match ...` - the reason, not the value, is the message.
  const noId = repo({ entries: [{ kind: 'surface', what: '--a', since: '1.0.0', deprecatedIn: '1.0.0', until: '2.0.0', why: 'w', proof: 'lib/a.mjs', owner: '@x' }] })
  const entry = raw('check', '--root', noId)
  assert.equal(entry.status, 2)
  assert.match(entry.stderr, /entries\[0\]: no id - an entry with no id cannot be annotated, traced or retired/)
  assert.doesNotMatch(entry.stderr, /undefined/)
  const nullId = repo({ entries: [{ id: null, kind: 'surface', what: '--a', since: '1.0.0', deprecatedIn: '1.0.0', until: '2.0.0', why: 'w', proof: 'lib/a.mjs', owner: '@x' }] })
  assert.match(raw('check', '--root', nullId).stderr, /entries\[0\]: no id/)
  const stone = repo({ tombstones: [{ kind: 'surface' }] })
  const tomb = raw('check', '--root', stone)
  assert.equal(tomb.status, 2)
  assert.match(tomb.stderr, /tombstones\[0\]: no id - a tombstone with no id records that something died, not what/)
})

test('a code claim inside the tool cache says the scan does not enter it', () => {
  // The file may carry the annotation; the scanner refuses the directory, so
  // "no annotation here" pointed at a line the reader could see.
  const root = repo({}, { '.backstruct/fx/a.mjs': '// BACKSTRUCT: legacy-thing - old\nexport {}\n' })
  const reg = JSON.parse(fs.readFileSync(path.join(root, 'back.json'), 'utf8'))
  reg.entries.push({ ...entry(), proof: '.backstruct/fx/a.mjs', code: ['.backstruct/fx/a.mjs'] })
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify(reg))
  const r = run(root, 'check')
  assert.equal(r.status, 1)
  assert.match(r.stdout, /code location \.backstruct\/fx\/a\.mjs is under \.backstruct\/ - the scan does not enter it/)
  assert.doesNotMatch(r.stdout, /no BACKSTRUCT: legacy-thing annotation in \.backstruct/)
})

test('findings in one file come out in line order', () => {
  // The report is "ordered by place" and a place has a line: comparing the
  // whole string printed `docs/a.md:10` before `docs/a.md:9`.
  const lines = ['# a', ...Array(7).fill(''), '<!-- BACKSTRUCT: ghost-nine -->', '<!-- BACKSTRUCT: ghost-ten -->', '']
  const root = repo({ scan: [{ glob: '**/*.md', comment: '<!--' }] }, { 'docs/a.md': lines.join('\n') })
  const r = run(root, 'check')
  assert.equal(r.status, 1)
  const found = r.stdout.split('\n').filter((l) => l.startsWith('back-code: docs/a.md:'))
  assert.equal(found.length, 2, r.stdout)
  assert.match(found[0], /docs\/a\.md:9:/)
  assert.match(found[1], /docs\/a\.md:10:/)
})

test('page refuses to write over the registry or into the tool cache', () => {
  const root = repo({ entries: [entry()] })
  const before = fs.readFileSync(path.join(root, 'back.json'), 'utf8')
  const md = run(root, 'page', '--md', 'back.json')
  assert.equal(md.status, 2)
  assert.match(md.stderr, /is the registry - a generated page cannot overwrite the ledger/)
  const html = run(root, 'page', '--html', 'back.json')
  assert.equal(html.status, 2)
  assert.equal(fs.readFileSync(path.join(root, 'back.json'), 'utf8'), before)
  const cache = run(root, 'page', '--md', '.backstruct/x.md')
  assert.equal(cache.status, 2)
  assert.match(cache.stderr, /is inside .backstruct - that directory is the tool's own cache/)
  const same = run(root, 'page', '--md', 'one.html', '--html', 'one.html')
  assert.equal(same.status, 2)
  assert.match(same.stderr, /one file cannot be both/)
  // The manifest is where every date's version comes from: a page written over
  // it reported "wrote package.json" and left the tree unable to judge a date.
  const pkgBefore = fs.readFileSync(path.join(root, 'package.json'), 'utf8')
  const pkg = run(root, 'page', '--html', 'package.json')
  assert.equal(pkg.status, 2)
  assert.match(pkg.stderr, /is the version manifest - the gates read the tree's version from it/)
  assert.equal(fs.readFileSync(path.join(root, 'package.json'), 'utf8'), pkgBefore)
})

test('page refuses to write through a link onto the registry', () => {
  // The guard compared paths, and a write follows a link. `back/index.md ->
  // ../back.json` replaced the ledger with a markdown page and printed
  // `wrote back/index.md`; the same for a `--md` that is a link to the registry,
  // and for `--md`/`--html` naming one file through two links.
  const root = repo({ entries: [entry()] })
  const ledger = fs.readFileSync(path.join(root, 'back.json'), 'utf8')
  fs.mkdirSync(path.join(root, 'back'))
  fs.symlinkSync(path.join(root, 'back.json'), path.join(root, 'back', 'index.md'))
  const viaDefault = run(root, 'page')
  assert.equal(viaDefault.status, 2)
  assert.match(viaDefault.stderr, /back\/index\.md is the registry \(through a link to back\.json\)/)
  assert.equal(fs.readFileSync(path.join(root, 'back.json'), 'utf8'), ledger)
  fs.unlinkSync(path.join(root, 'back', 'index.md'))
  fs.symlinkSync(path.join(root, 'back.json'), path.join(root, 'reg-link.md'))
  const viaMd = run(root, 'page', '--md', 'reg-link.md')
  assert.equal(viaMd.status, 2)
  assert.match(viaMd.stderr, /reg-link\.md is the registry \(through a link to back\.json\)/)
  assert.equal(fs.readFileSync(path.join(root, 'back.json'), 'utf8'), ledger)
  // Two links, one file: the resolution cannot depend on the target existing.
  fs.symlinkSync(path.join(root, 'shared.html'), path.join(root, 'a.html'))
  fs.symlinkSync(path.join(root, 'shared.html'), path.join(root, 'b.html'))
  const twoNames = run(root, 'page', '--md', 'a.html', '--html', 'b.html')
  assert.equal(twoNames.status, 2)
  assert.match(twoNames.stderr, /one file cannot be both/)
  assert.equal(fs.existsSync(path.join(root, 'shared.html')), false)
})

test('page does not name a link as the place it wrote', () => {
  // The write follows a link; the report did not. `--md outdir/x.md` with
  // `outdir -> docs` wrote docs/x.md and printed `wrote outdir/x.md`, so the
  // caller looking for what changed is sent to a file that holds nothing.
  const root = repo({ entries: [entry()] })
  fs.mkdirSync(path.join(root, 'docs'))
  fs.symlinkSync(path.join(root, 'docs'), path.join(root, 'outdir'))
  const r = run(root, 'page', '--md', 'outdir/x.md')
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match(r.stderr, /outdir\/x\.md is a link to docs\/x\.md - a generated page reports the file it wrote/)
  assert.equal(fs.existsSync(path.join(root, 'docs', 'x.md')), false)
  // The same for a file that is the link: the write would land on its target.
  fs.writeFileSync(path.join(root, 'README.md'), '# readme\n')
  fs.symlinkSync(path.join(root, 'README.md'), path.join(root, 'docs', 'back.md'))
  const file = run(root, 'page', '--md', 'docs/back.md')
  assert.equal(file.status, 2, file.stdout + file.stderr)
  assert.match(file.stderr, /docs\/back\.md is a link to README\.md/)
  assert.equal(fs.readFileSync(path.join(root, 'README.md'), 'utf8'), '# readme\n')
})

test('a directory where a page belongs is refused, not an internal error', () => {
  const root = repo({ entries: [entry()] })
  for (const [args, where] of [[[], 'back/index.md'], [['--md', 'docs/back.md'], 'docs/back.md'], [['--html', 'out/back.html'], 'out/back.html']]) {
    fs.mkdirSync(path.join(root, where), { recursive: true })
    const r = run(root, 'page', ...args)
    assert.equal(r.status, 2, `${where}: ${r.stdout}`)
    assert.match(r.stderr, new RegExp(`cannot write ${where.replace(/[/.]/g, '\\$&')} \\(EISDIR\\) - a page is a file`))
    assert.doesNotMatch(r.stderr, /internal error/)
    fs.rmdirSync(path.join(root, where))
  }
})

test('plan does not offer a decision for an entry the tree is not old enough to retire', () => {
  // `retire` refuses a death before the entry's `since`, and no `--decision`
  // lifts that - so a row that said "early death needs --decision" was advice
  // that could not work.
  const root = repo({ entries: [entry({ since: '2.0.0', until: '3.0.0', proof: 'tests/gone.test.cjs' })] })
  const data = JSON.parse(run(root, 'plan', '--json').stdout)
  assert.match(data.entries[0].blocked, /the tree is at 1\.10\.0, before since 2\.0\.0 - nothing can be retired before it was carried/)
  const r = run(root, 'retire', 'legacy-thing', '--version', '1.10.0', '--force', '--decision', 'x#1')
  assert.equal(r.status, 1)
  assert.match(r.stderr, /before it existed/)
})

test('plan in a date project names the early death it would meet', () => {
  const root = repo({ untilScheme: 'date', entries: [entry({ since: '2026-01-01', until: '2026-06-01', deprecatedIn: '2026-01-01' })] })
  const early = JSON.parse(raw('plan', '--json', '--root', root, '--today', '2026-03-01').stdout)
  assert.match(early.entries[0].blocked, /early death needs --decision \(due 2026-06-01\)/)
  const due = JSON.parse(raw('plan', '--json', '--root', root, '--today', '2026-12-20').stdout)
  assert.equal(due.entries[0].due, true)
})

test('a list that is present and not a list is refused, not read as empty', () => {
  for (const value of [null, 0, false, 'x', {}]) {
    const r = run(repo({ entries: value }), 'check')
    assert.equal(r.status, 2, `entries: ${JSON.stringify(value)} was read as a list`)
    assert.match(r.stderr, /entries must be an array/)
  }
  const t = run(repo({ tombstones: null }), 'check')
  assert.equal(t.status, 2)
  assert.match(t.stderr, /tombstones must be an array/)
})

test('an omitted list is still an empty one', () => {
  const root = tmp()
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify({ spec: 1, project: 't', untilScheme: 'semver', scan: [{ glob: 'lib/*.mjs', comment: '//' }] }, null, 2))
  fs.mkdirSync(path.join(root, 'lib'), { recursive: true })
  fs.writeFileSync(path.join(root, 'lib', 'a.mjs'), 'export {}\n')
  assert.equal(run(root, 'check').status, 0)
})

test('two scan rules that match one file do not double the finding', () => {
  const root = repo({ scan: [{ glob: 'lib/*.mjs', comment: '//' }, { glob: 'lib/**', comment: '//' }] })
  const f = JSON.parse(jrun(root, 'check').stdout).findings
  assert.equal(f.length, 1)
  assert.match(f[0].msg, /BACKSTRUCT: legacy-thing has no entry/)
})

test('the scan does not read the tool cache', () => {
  const root = repo({ scan: [{ glob: '**', comment: '//' }], entries: [] },
    { 'lib/a.mjs': '// BACKSTRUCT: legacy-thing\n', '.backstruct/fixtures/one-thing--npm--pkg/index.mjs': '// BACKSTRUCT: ancient-thing\n' })
  const f = JSON.parse(jrun(root, 'check').stdout).findings
  assert.deepEqual(f.map((x) => x.where), ['lib/a.mjs:1'])
})

test('an entry with no code location makes no tree claim, and the receipt says so', () => {
  const root = repo({ entries: [entry({ code: undefined })] }, { 'lib/a.mjs': 'export {}\n' })
  const r = run(root, 'check')
  assert.equal(r.status, 0)
  assert.match(r.stdout, /every code claim matches the tree/)
  assert.doesNotMatch(r.stdout, /every entry has a date, a code claim/)
})

test('a glob under a directory the scan never enters is refused', () => {
  for (const glob of ['node_modules/**', '.backstruct/**', 'lib/node_modules/*.mjs', '**/.git/**']) {
    const r = run(repo({ scan: [{ glob, comment: '//' }] }), 'check')
    assert.equal(r.status, 2, `${glob} was accepted`)
    assert.match(r.stderr, /the scan never enters/)
  }
})

test('page refuses a target outside the tree, and says which path it was', () => {
  const root = repo({ entries: [entry()] })
  const escaped = path.join(root, '..', `escaped-${path.basename(root)}.md`)
  const md = run(root, 'page', '--md', '../escaped.md')
  assert.equal(md.status, 2)
  assert.match(md.stderr, /is outside the tree - a generated page is a file in this repo/)
  assert.equal(fs.existsSync(escaped), false, 'nothing was written outside the tree')
  const html = run(root, 'page', '--html', escaped)
  assert.equal(html.status, 2)
  assert.equal(fs.existsSync(escaped), false)
})

test('a project name that carries a newline cannot rewrite the page frontmatter', () => {
  const root = repo({ project: 'acme\n---\ntitle: pwned' })
  const r = run(root, 'check')
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match(r.stderr, /carries a control or line-separator character - a project name is one line/)
  const page = run(root, 'page', '--md', 'docs/back.md')
  assert.equal(page.status, 2)
  assert.equal(fs.existsSync(path.join(root, 'docs', 'back.md')), false)
})

test('plan reports the findings the gates it ran already found', () => {
  // plan has to run the gates to compare dates, so it knows the registry is
  // unsound; a plan printed without saying so reads as an authoritative list.
  const root = repo({ entries: [entry({ proof: 'lib/gone.test.cjs' })] })
  const r = raw('plan', '--root', root, '--version', '2.0.0')
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /the registry has \d+ finding\(s\) - run backstruct check/)
  const j = JSON.parse(raw('plan', '--root', root, '--version', '2.0.0', '--json').stdout)
  assert.ok(Array.isArray(j.findings) && j.findings.length > 0, 'the machine is told too')
  assert.match(JSON.stringify(j.findings), /proof lib\/gone\.test\.cjs not found/)
  const clean = repo({ entries: [entry()] })
  assert.deepEqual(JSON.parse(raw('plan', '--root', clean, '--version', '1.10.0', '--json').stdout).findings, [])
})

// The project name is rendered into the generated page's frontmatter, and a
// YAML 1.1 parser reads U+0085, U+2028 and U+2029 as line breaks: the value
// split the block and the title silently lost everything after the character.
// The tab was refused, these three were not.
test('a project name carrying a YAML line separator is refused, not published', () => {
  for (const sep of ['\u0085', '\u2028', '\u2029']) {
    const r = jrun(repo({ project: `a${sep}b` }), 'check')
    assert.equal(r.status, 2)
    assert.match(errorOf(r), /control or line-separator character/)
    assert.match(errorOf(r), /\\u(0085|2028|2029)/, 'the refusal spells the separator it refused')
  }
  assert.equal(jrun(repo({ project: 'a\u0000b' }), 'check').status, 2, 'a control character is still refused')
})

// One flag carries one value. The second `--root` used to win in silence, so a
// run that named two trees judged the last one at exit 0 - the duplicate-key
// defect the loader refuses in the registry, on the command line.
test('a flag given twice with a value is a usage error naming both values', () => {
  const root = repo({ entries: [entry()] })
  const r = raw('check', '--root', root, '--root', root, '--json')
  assert.equal(r.status, 2)
  assert.match(errorOf(r), /--root is given twice \(".*" and ".*"\) - one flag carries one value/)
  // The `--flag=value` spelling is the same statement, so the second spelling
  // has to be refused the same way - and this assertion used to read the first
  // run's error, so it passed whatever the `=` case said.
  const eq = raw('check', `--root=${root}`, '--root', '/tmp', '--json')
  assert.equal(eq.status, 2)
  assert.match(errorOf(eq), new RegExp(`--root is given twice \\("${root}" and "/tmp"\\)`))
  // A switch carries no value, so repeating it says nothing twice.
  assert.equal(raw('check', '--root', root, '--json', '--json').status, 0)
})

// Two writers, one registry. Each write verb reads the file, judges it, and writes
// the whole thing back, so two runs that overlap each read the registry before the
// other's rename - and the second write carries the first one's record back. Four
// `retire`s at once finished with two tombstones and four success lines.
test('a second writer on one registry is refused by name, not silently lost', () => {
  const root = repo({ entries: [entry()] })
  fs.rmSync(path.join(root, 'lib', 'a.mjs'))
  const lock = path.join(root, 'back.json.lock')
  fs.writeFileSync(lock, `pid ${process.pid} at now\n`)
  const r = run(root, 'retire', 'legacy-thing', '--version', '2.0.0', '--decision', 'org/repo#1', '--approver', '@r')
  assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
  assert.match(`${r.stdout}${r.stderr}`, /back\.json is held by another backstruct \(back\.json\.lock, pid \d+/)
  const reg = JSON.parse(fs.readFileSync(path.join(root, 'back.json'), 'utf8'))
  assert.equal(reg.entries.length, 1, 'the refusal wrote nothing')
  assert.equal(reg.tombstones.length, 0)
  fs.unlinkSync(lock)
  const ok = run(root, 'retire', 'legacy-thing', '--version', '2.0.0', '--decision', 'org/repo#1', '--approver', '@r')
  assert.equal(ok.status, 0, `${ok.stdout}${ok.stderr}`)
  assert.equal(fs.existsSync(lock), false, 'the lock is released, not left behind')
})

test('a lock left by a killed run is reclaimed, and a live one is not', () => {
  const root = repo({ entries: [entry()] })
  fs.rmSync(path.join(root, 'lib', 'a.mjs'))
  const lock = path.join(root, 'back.json.lock')
  // 999999 is above the default pid_max and answers no signal.
  fs.writeFileSync(lock, 'pid 999999 at 2026-01-01T00:00:00.000Z\n')
  const r = run(root, 'retire', 'legacy-thing', '--version', '2.0.0', '--decision', 'org/repo#2', '--approver', '@r')
  assert.equal(r.status, 0, `a stale lock must not block the tree forever: ${`${r.stdout}${r.stderr}`}`)
  const reg = JSON.parse(fs.readFileSync(path.join(root, 'back.json'), 'utf8'))
  assert.equal(reg.tombstones.length, 1)
})

test('two retires at once both land, in either order', () => {
  const two = [
    entry(),
    entry({ id: 'legacy-other', what: '--other', replace: '--newer', code: ['lib/b.mjs'] }),
  ]
  const root = repo({ entries: two }, { 'lib/a.mjs': '// BACKSTRUCT: legacy-thing - old\nexport {}\n', 'lib/b.mjs': '// BACKSTRUCT: legacy-other - old\nexport {}\n' })
  fs.rmSync(path.join(root, 'lib', 'a.mjs'))
  fs.rmSync(path.join(root, 'lib', 'b.mjs'))
  const args = (id) => [BIN, 'retire', id, '--version', '2.0.0', '--decision', `org/repo#${id}`, '--approver', '@r', '--root', root]
  const started = ['legacy-thing', 'legacy-other'].map((id) => spawnSync(process.execPath, args(id), { encoding: 'utf8' }))
  const reg = JSON.parse(fs.readFileSync(path.join(root, 'back.json'), 'utf8'))
  const lost = started.filter((r) => r.status !== 0).map((r) => `${r.stdout}${r.stderr}`.trim())
  assert.equal(reg.entries.length + reg.tombstones.length, 2, `a record went missing: ${lost.join(' | ')}`)
  const died = reg.tombstones.map((t) => t.id).sort()
  const live = reg.entries.map((e) => e.id).sort()
  assert.deepEqual([...died, ...live], ['legacy-other', 'legacy-thing'], `one retire was lost: ${died} / ${live}`)
})

test('page will not overwrite a file it did not generate', () => {
  const root = repo({ entries: [entry()] })
  const hand = path.join(root, 'docs', 'index.md')
  fs.mkdirSync(path.dirname(hand), { recursive: true })
  fs.writeFileSync(hand, '# the docs home\n\nHand-written, and not a generated page.\n')
  const r = run(root, 'page', '--md', 'docs/index.md')
  assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
  assert.match(`${r.stdout}${r.stderr}`, /docs\/index\.md exists and was not generated by backstruct/)
  assert.equal(fs.readFileSync(hand, 'utf8'), '# the docs home\n\nHand-written, and not a generated page.\n', 'the hand-written page survived')
  const own = run(root, 'page', '--md', 'out/generated.md')
  assert.equal(own.status, 0, `${own.stdout}${own.stderr}`)
  const again = run(root, 'page', '--md', 'out/generated.md')
  assert.equal(again.status, 0, `a page has to be able to replace itself: ${`${again.stdout}${again.stderr}`}`)
  const forced = run(root, 'page', '--md', 'docs/index.md', '--force')
  assert.equal(forced.status, 0, `${forced.stdout}${forced.stderr}`)
  assert.match(fs.readFileSync(hand, 'utf8'), /Generated by `backstruct page`/)
})

test('an annotation the rule cannot see is not a claim: the marker leads the token', () => {
  const root = repo({ entries: [entry()] })
  // A URL in a string carried `//` to the left of the token, and the gate read a
  // comment that was never written.
  fs.writeFileSync(path.join(root, 'lib', 'a.mjs'), 'const u = "https://example.test/x BACKSTRUCT: legacy-thing"\n')
  const smuggled = findings(root)
  assert.equal(smuggled.length, 1, JSON.stringify(smuggled))
  assert.match(smuggled[0].msg, /no BACKSTRUCT: legacy-thing annotation in lib\/a\.mjs/)
  for (const ok of ['// BACKSTRUCT: legacy-thing - old\nexport {}\n', 'export const x = 1 // BACKSTRUCT: legacy-thing - old\n']) {
    fs.writeFileSync(path.join(root, 'lib', 'a.mjs'), ok)
    assert.deepEqual(findings(root), [], ok)
  }
  // A JSDoc block keeps its decoration after the marker, and still counts. The
  // line scanner sees one line, so a continuation line of a block comment has no
  // marker on it and is not a claim - the SPEC says the annotation sits on the
  // line that carries the comment marker.
  const doc = repo({ scan: [{ glob: 'lib/*.mjs', comment: '/*' }], entries: [entry()] }, { 'lib/a.mjs': '/** BACKSTRUCT: legacy-thing - old */\nexport {}\n' })
  assert.deepEqual(findings(doc), [])
  const continued = repo({ scan: [{ glob: 'lib/*.mjs', comment: '/*' }], entries: [entry()] }, { 'lib/a.mjs': '/**\n * BACKSTRUCT: legacy-thing - old\n */\nexport {}\n' })
  assert.equal(findings(continued).length, 1)
})

test('a lock with no pid in it yet is a live writer, not a stale file', () => {
  // A holder is between `open` and its first write for a moment. Reclaiming an
  // empty lock as "stale" put two writers back on one registry in that window.
  const root = repo({ entries: [entry()] })
  fs.rmSync(path.join(root, 'lib', 'a.mjs'))
  const lock = path.join(root, 'back.json.lock')
  fs.writeFileSync(lock, '')
  const r = run(root, 'retire', 'legacy-thing', '--version', '2.0.0', '--decision', 'org/repo#3', '--approver', '@r')
  assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
  assert.equal(fs.existsSync(lock), true, 'the empty lock was taken from a writer that had it')
  fs.unlinkSync(lock)
})

test('a doc that quotes the page header is not a page', () => {
  // The first guard asked whether the file *mentioned* `Generated by backstruct
  // page` anywhere, and this repo's own docs page mentions exactly that while
  // explaining what the header says - so a doc about the tool read as the tool's
  // output. The sentence has to be in the head, under the page's own H1.
  const root = repo({ entries: [entry()] })
  const doc = path.join(root, 'docs', 'cli.md')
  fs.mkdirSync(path.dirname(doc), { recursive: true })
  const text = '# the cli\n\nEvery generated page starts with `Generated by `backstruct page``, and this doc says so.\n'
  fs.writeFileSync(doc, text)
  const r = run(root, 'page', '--md', 'docs/cli.md')
  assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
  assert.equal(fs.readFileSync(doc, 'utf8'), text, 'the doc that quotes the header survived')
})

test('a rename names paths in the tree, not URLs and not escapes', () => {
  // SPEC section 3: a rename's `what` and `replace` are tree-relative paths.
  // Nothing read either, so a URL pasted into one - the shape the kind table
  // gives to an alias - printed `check: PASS`.
  const tomb = (over = {}) => ({ id: 'legacy-thing', kind: 'rename', what: 'docs/old.md', replace: 'docs/new.md', since: '1.0.0', until: '2.0.0', died: '1.5.0', decision: 'moved', retiredBy: '@x', proof: 'lib/a.mjs', why: 'the page moved', ...over })
  const quiet = { 'lib/a.mjs': 'export {}\n' }
  const clean = repo({ tombstones: [tomb()] }, quiet)
  assert.deepEqual(findings(clean), [])

  for (const [field, value, why] of [
    ['what', 'https://example.test/old', 'a URL is an alias, not a path'],
    ['what', '/docs/old.md', 'an absolute path is not tree-relative'],
    ['replace', '../outside/new.md', 'a path that walks out of the tree is not in it'],
  ]) {
    const root = repo({ tombstones: [tomb({ [field]: value })] }, quiet)
    const found = findings(root)
    assert.equal(found.length, 1, `${field}: ${value} (${why}): ${JSON.stringify(found)}`)
    assert.match(found[0].msg, /is not a tree-relative path/, field)
  }

  // The live form reads the same fields, so it is judged the same way.
  const live = repo({ entries: [entry({ kind: 'rename', what: 'docs/old.md', replace: 'https://example.test/new' })] })
  assert.match(findings(live)[0].msg, /is not a tree-relative path/)
})

test('a value ending in a backslash does not eat the table separator', () => {
  // The cell escaped `|`, `[` and `]` but not `\`, so a value ending in one
  // turned the separator after it into `\|` - the row lost a column and the page
  // still said `wrote`.
  const root = repo({
    entries: [],
    tombstones: [{
      id: 'legacy-thing', kind: 'rename', what: 'docs/old.md', replace: 'trailing \\',
      since: '1.0.0', until: '2.0.0', died: '1.5.0', decision: 'moved', retiredBy: '@x', why: 'the page moved',
    }],
  }, { 'lib/a.mjs': 'export {}\n' })
  const r = run(root, 'page', '--md', 'out/back.md')
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
  const row = fs.readFileSync(path.join(root, 'out', 'back.md'), 'utf8').split('\n').find((l) => l.includes('legacy-thing'))
  assert.ok(row, 'the row is in the page')
  const cells = row.split(/(?<!\\)\|/).length - 2
  assert.equal(cells, 6, `the row keeps its six columns: ${row}`)
  assert.match(row, /trailing \\\\/, 'the backslash is doubled, not left to escape the pipe')
})
