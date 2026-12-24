// Dates and versions: every version-shaped field is a version in the project's
// own scheme, the order of a record is coherent, and a comparison that cannot
// be made is never reported as one that says "equal".
const { test } = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const BIN = path.join(__dirname, '..', 'bin', 'backstruct.mjs')
const dirs = []
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-dates-')); dirs.push(d); return d }
test.after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }) })

const base = { spec: 1, project: 't', untilScheme: 'semver', scan: [{ glob: 'lib/*.mjs', comment: '//' }], entries: [], tombstones: [] }
const entry = (over = {}) => ({ id: 'legacy-thing', kind: 'surface', what: '--old', replace: '--new', since: '1.0.0', until: '2.0.0', deprecatedIn: '1.0.0', proof: 'lib/a.mjs', code: ['lib/a.mjs'], owner: '@x', why: 'the new flag replaced it', ...over })

function repo(registry = {}, files = { 'lib/a.mjs': '// BACKSTRUCT: legacy-thing\n' }) {
  const root = tmp()
  fs.writeFileSync(path.join(root, 'package.json'), '{"name":"t","version":"1.10.0"}\n')
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify({ ...base, ...registry }, null, 2))
  for (const [rel, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true })
    fs.writeFileSync(path.join(root, rel), body)
  }
  return root
}
const raw = (...args) => spawnSync(process.execPath, [BIN, ...args], { encoding: 'utf8' })
const jrun = (root, ...args) => raw(...args, '--root', root, '--json')
const findings = (root) => JSON.parse(jrun(root, 'check').stdout).findings
const messages = (root) => findings(root).map((f) => f.msg).join('\n')

test('since is required, and it is a version in the project scheme', () => {
  const missing = repo({ entries: [{ ...entry(), since: undefined }] })
  assert.match(messages(missing), /no since/)
  const garbage = repo({ entries: [entry({ since: 'soon' })] })
  assert.match(messages(garbage), /since "soon" is not a semver/)
})

test('a warning that starts before the surface exists is refused', () => {
  // The mirror of `deprecatedIn` after `until`, which was refused while this
  // direction passed: a record could say the warning began in 1.0.0 with the
  // surface born in 2.0.0, and `check` reported nothing.
  assert.match(messages(repo({ entries: [entry({ since: '2.0.0', until: '3.0.0', deprecatedIn: '1.0.0' })] })), /deprecatedIn 1\.0\.0 is before since 2\.0\.0/)
  // Born deprecated is a real thing, so the two dates may be the same.
  assert.doesNotMatch(messages(repo({ entries: [entry({ since: '1.5.0', until: '3.0.0', deprecatedIn: '1.5.0' })] })), /before since/)
})

test('an entry that dies in the version it was born is not a deprecation', () => {
  assert.match(messages(repo({ entries: [entry({ since: '2.0.0' })] })), /not before until/)
  assert.match(messages(repo({ entries: [entry({ since: '3.0.0' })] })), /not before until/)
})

test('deprecatedIn and a data migration from/to are versions in the same scheme', () => {
  const wrong = repo({ untilScheme: 'date', entries: [entry({ since: '2025-01-01', until: '2027-01-01', deprecatedIn: '1.0.0' })] })
  assert.match(messages(wrong), /deprecatedIn "1.0.0" is not a date/)
  const data = repo({ entries: [entry({ kind: 'data', from: 'old', to: 'new' })] })
  assert.match(messages(data), /from "old" is not a semver/)
  assert.match(messages(data), /to "new" is not a semver/)
})

test('a date that is not on the calendar is not a date', () => {
  for (const until of ['2026-13-45', '2026-02-30', '2026-00-10', '2026-01-32']) {
    const root = repo({ untilScheme: 'date', entries: [entry({ since: '2025-01-01', until, deprecatedIn: '2025-01-01' })] })
    assert.match(messages(root), /is not a date/, `${until} was accepted`)
  }
  const leap = repo({ untilScheme: 'date', entries: [entry({ since: '2024-01-01', until: '2024-02-29', deprecatedIn: '2024-01-01' })] })
  assert.doesNotMatch(messages(leap), /is not a date/)
})

test('a tombstone names what died, and the version it died at is readable', () => {
  const noWhat = repo({ entries: [], tombstones: [{ id: 'legacy-thing', kind: 'surface', replace: '--new', died: '1.9.0' }] }, { 'lib/a.mjs': '// BACKSTRUCT-TOMBSTONE: legacy-thing -> --new, died 1.9.0\n' })
  assert.match(messages(noWhat), /no what - a tombstone has to name/)
  const garbage = repo({ entries: [], tombstones: [{ id: 'legacy-thing', kind: 'surface', what: '--old', replace: '--new', died: 'soon' }] }, { 'lib/a.mjs': '// BACKSTRUCT-TOMBSTONE: legacy-thing -> --new, died soon\n' })
  assert.match(messages(garbage), /died "soon" is not a semver/)
})

test('build metadata is valid semver, and a prerelease has not reached its release', () => {
  assert.equal(raw('check', '--root', repo({ entries: [entry({ until: '2.0.0+build.5' })] })).status, 0)
  const root = repo({ entries: [entry({ until: '1.0.0', proof: 'lib/gone.mjs' })] })
  const plan = JSON.parse(jrun(root, 'plan', '--version', '1.0.0-rc.1').stdout).entries
  assert.equal(plan[0].due, false, '1.0.0-rc.1 must not count as having reached 1.0.0')
  const released = JSON.parse(jrun(root, 'plan', '--version', '1.0.0').stdout).entries
  assert.equal(released[0].due, true)
})
