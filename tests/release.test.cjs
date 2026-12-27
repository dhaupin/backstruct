// A release is a claim (the version) with a receipt (the notes and the post).
const { test } = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const BIN = path.join(__dirname, '..', 'bin', 'backstruct.mjs')
const dirs = []
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-rel-')); dirs.push(d); return d }
test.after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }) })

function repo({ version = '1.10.0', changelog, post = true } = {}) {
  const root = tmp()
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 't', version }))
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify({ spec: 1, project: 't', untilScheme: 'semver', entries: [], tombstones: [] }))
  if (changelog !== null) fs.writeFileSync(path.join(root, 'CHANGELOG.md'), changelog ?? `# Changelog\n\n## [Unreleased]\n\n## [${version}] - 2026-12-19\n\n### Fixed\n\n- a thing (#1)\n`)
  if (post) {
    fs.mkdirSync(path.join(root, 'docs', 'discussions'), { recursive: true })
    fs.writeFileSync(path.join(root, 'docs', 'discussions', `2026-12-19-v${version}.md`), `---\ntitle: v\nversion: ${version}\n---\n\nWhat changed, and why it matters.\n`)
  }
  return root
}
const run = (root, ...a) => spawnSync(process.execPath, [BIN, 'release', '--root', root, '--json', ...a], { encoding: 'utf8' })
const gates = (root) => JSON.parse(run(root).stdout)

test('a directory where a post or the notes belong is a finding, not an internal error', () => {
  // `readdirSync` matched the directory's name and `readFileSync` then threw
  // EISDIR, which the top-level handler reported as a bug in the tool.
  const postDir = repo({ post: false })
  fs.mkdirSync(path.join(postDir, 'docs', 'discussions', '2026-12-19-v1.10.0.md'), { recursive: true })
  const r = run(postDir)
  assert.equal(r.status, 1, r.stdout)
  assert.match(r.stdout, /is not a regular file - an announcement is a file with frontmatter, and a directory cannot stand in for one/)
  assert.doesNotMatch(r.stdout, /internal error/)
  // A directory named CHANGELOG.md is not "no changelog".
  const clDir = repo({ changelog: null })
  fs.mkdirSync(path.join(clDir, 'CHANGELOG.md'))
  const c = run(clDir)
  assert.equal(c.status, 1, c.stdout)
  assert.match(c.stdout, /cannot read the changelog \(EISDIR\) - a release is a version with notes/)
  assert.doesNotMatch(c.stdout, /no changelog/)
})

test('a version with dated notes and a post passes', () => {
  assert.deepEqual(gates(repo()), { ok: true, findings: [] })
})

test('a changelog heading that disagrees with the package fails', () => {
  const root = repo({ version: '1.11.0', changelog: '# Changelog\n\n## [Unreleased]\n\n## [1.10.0] - 2026-12-19\n\n- a thing\n' })
  assert.match(JSON.stringify(gates(root)), /top heading is 1\.10\.0, the package is 1\.11\.0/)
})

test('a dated heading with no entries under it fails', () => {
  // The heading existed, so the version was called released with no notes to read.
  // The post already refused this shape ("frontmatter only"); the changelog did not.
  const empty = repo({ changelog: '# Changelog\n\n## [Unreleased]\n\n## [1.10.0] - 2026-12-19\n\n## [1.9.0] - 2026-12-01\n\n- an older thing\n' })
  assert.match(JSON.stringify(gates(empty)), /the section for 1\.10\.0 is dated 2026-12-19 but carries no entries/)
  // Sub-headings alone are still no notes.
  const headed = repo({ changelog: '# Changelog\n\n## [Unreleased]\n\n## [1.10.0] - 2026-12-19\n\n### Fixed\n\n## [1.9.0] - 2026-12-01\n\n- an older thing\n' })
  assert.match(JSON.stringify(gates(headed)), /carries no entries/)
  // The shipped shape, a heading with a bullet, still passes.
  assert.deepEqual(gates(repo()), { ok: true, findings: [] })
})

test('a version with no announcement post fails', () => {
  const root = repo({ post: false })
  assert.match(JSON.stringify(gates(root)), /no post for v1\.10\.0/)
})

test('a missing changelog fails', () => {
  assert.match(JSON.stringify(gates(repo({ changelog: null }))), /"gate":"release-changelog","where":"CHANGELOG\.md","msg":"no changelog/)
})

test('--pkg takes an absolute path, like every other file flag', () => {
  // Every other path flag resolves against --root and honors an absolute path
  // (`resolve`); `--pkg` joined the value onto the root, so `/tmp/pkg.json`
  // became `<root>/tmp/pkg.json` and the run refused a file that was there.
  const root = repo({ version: '1.10.0' })
  const elsewhere = path.join(tmp(), 'pkg.json')
  fs.writeFileSync(elsewhere, JSON.stringify({ name: 't', version: '1.10.0' }))
  const r = run(root, '--pkg', elsewhere)
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.deepEqual(JSON.parse(r.stdout).findings, [])
  // A version that disagrees is still a finding, so the flag is read and compared.
  fs.writeFileSync(elsewhere, JSON.stringify({ name: 't', version: '1.9.0' }))
  const bad = run(root, '--pkg', elsewhere)
  assert.equal(bad.status, 1, bad.stdout + bad.stderr)
  assert.match(bad.stdout, /--version says|1\.9\.0/)
})

test('a mid-cycle Unreleased is tracked work, not a finding', () => {
  const root = repo({ changelog: '# Changelog\n\n## [Unreleased]\n\n### Added\n\n- something new\n\n## [1.10.0] - 2026-12-19\n\n- a thing\n' })
  assert.deepEqual(gates(root), { ok: true, findings: [] })
})

test('an Unreleased under a dated heading would ship as that release', () => {
  const root = repo({ changelog: '# Changelog\n\n## [1.10.0] - 2026-12-19\n\n- a thing\n\n## [Unreleased]\n\n### Added\n\n- something new\n' })
  assert.match(JSON.stringify(gates(root)), /would ship as that release/)
})

test('a post that quotes its version, or comments it, still names the version', () => {
  for (const line of ['version: "1.10.0"', "version: '1.10.0'", 'version: 1.10.0  # the release', 'version: v1.10.0']) {
    const root = repo()
    fs.writeFileSync(path.join(root, 'docs', 'discussions', '2026-12-19-v1.10.0.md'), `---\ntitle: v\n${line}\n---\n\nWhat changed.\n`)
    assert.deepEqual(gates(root), { ok: true, findings: [] }, line)
  }
})

test('a release candidate is a version, in the notes and in the post', () => {
  const root = repo({ version: '1.10.0-rc.1', changelog: '# Changelog\n\n## [1.10.0-rc.1] - 2026-12-19\n\n### Added\n\n- a thing\n' })
  assert.deepEqual(gates(root), { ok: true, findings: [] })
})

test('a post for another version is not this version\'s announcement', () => {
  const root = repo({ version: '1.10.0-rc.1', changelog: '# Changelog\n\n## [1.10.0-rc.1] - 2026-12-19\n\n### Added\n\n- a thing\n' })
  fs.writeFileSync(path.join(root, 'docs', 'discussions', '2026-12-19-v1.10.0-rc.1.md'), '---\nversion: 1.10.0\n---\n')
  const out = gates(root)
  assert.equal(out.ok, false)
  assert.match(out.findings[0].msg, /1\.10\.0-rc\.1/)
})

test('a build-metadata version finds its post, and its neighbour is still another version', () => {
  // `+` was interpolated as a regex quantifier, so `v1.0.0+build.7` matched
  // nothing and a post that was there read as "no post".
  const root = repo({ version: '1.0.0+build.7' })
  assert.deepEqual(gates(root), { ok: true, findings: [] })
  // The guards still separate a neighbour that begins with this version.
  const post = path.join(root, 'docs', 'discussions', '2026-12-19-v1.0.0+build.7.md')
  fs.renameSync(post, path.join(root, 'docs', 'discussions', '2026-12-19-v1.0.0+build.70.md'))
  assert.match(JSON.stringify(gates(root)), /no post for v1\.0\.0\+build\.7/)
})

test('a manifest with no version is not a release that passed', () => {
  const root = repo({ version: undefined, changelog: '# Changelog\n\n## [1.0.0] - 2026-12-19\n' })
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 't' }))
  fs.mkdirSync(path.join(root, 'docs', 'discussions'), { recursive: true })
  fs.writeFileSync(path.join(root, 'docs', 'discussions', 'a.md'), '---\nversion: 1.0.0\n---\n')
  const out = gates(root)
  assert.equal(out.ok, false)
  assert.match(out.findings[0].msg, /names no version/)
})

test('a manifest that is not JSON says it could not be read', () => {
  const root = repo({ changelog: '# Changelog\n\n## [1.0.0] - 2026-12-19\n' })
  fs.writeFileSync(path.join(root, 'package.json'), 'not json')
  const out = gates(root)
  assert.equal(out.ok, false)
  assert.match(out.findings[0].msg, /cannot read a version/)
})

test('release reads --version, the flag the docs and --help both name', () => {
  const root = repo()
  assert.deepEqual(JSON.parse(run(root, '--version', '1.10.0').stdout), { ok: true, findings: [] })
  const out = JSON.parse(run(root, '--version', '1.9.0').stdout)
  assert.match(JSON.stringify(out), /--version says 1\.9\.0, package\.json says 1\.10\.0 - a release is one version/)
  assert.match(JSON.stringify(out), /the version is 1\.9\.0/, 'the heading is compared with the flag, and the message does not call it the package')
})

test('a --version that is not a version is usage, not a finding', () => {
  const r = run(repo(), '--version', 'banana')
  assert.equal(r.status, 2)
  assert.match(JSON.parse(r.stdout).error.message, /is not a version/)
})

test('a prerelease post does not stand in for the release', () => {
  const root = repo({ post: false })
  const disc = path.join(root, 'docs', 'discussions')
  fs.mkdirSync(disc, { recursive: true })
  fs.writeFileSync(path.join(disc, '2026-12-19-v1.10.0-rc.1.md'), '---\ntitle: rc\nversion: 1.10.0-rc.1\n---\n')
  const out = JSON.parse(run(root).stdout)
  assert.match(JSON.stringify(out), /no post for v1\.10\.0/)
})

test('a heading dated on a day that never happened is not a dated entry', () => {
  // The shape matched, so `2026-13-01` read as a dated release and the verb
  // reported notes for a day that does not exist.
  const root = repo({ changelog: '# Changelog\n\n## [1.10.0] - 2026-13-01\n\n### Fixed\n\n- a thing\n' })
  const { ok, findings } = gates(root)
  assert.equal(ok, false)
  assert.match(findings[0].msg, /dated 2026-13-01, which is not a date on the calendar/)
})

test('a post that is frontmatter and nothing else announces nothing', () => {
  const root = repo()
  fs.writeFileSync(path.join(root, 'docs', 'discussions', '2026-12-19-v1.10.0.md'), '---\ntitle: v\nversion: 1.10.0\n---\n')
  const { ok, findings } = gates(root)
  assert.equal(ok, false)
  assert.match(findings[0].msg, /the post is frontmatter only - an announcement with no text announces nothing/)
  fs.writeFileSync(path.join(root, 'docs', 'discussions', '2026-12-19-v1.10.0.md'), '---\ntitle: v\nversion: 1.10.0\n---\n\n## What changed\n\n- a thing\n')
  assert.deepEqual(gates(root), { ok: true, findings: [] })
})
