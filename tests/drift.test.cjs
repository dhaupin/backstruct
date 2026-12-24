// A stone is point-in-time; drift is what keeps it from lying quietly.
const { test } = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const BIN = path.join(__dirname, '..', 'bin', 'backstruct.mjs')
const dirs = []
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-drift-')); dirs.push(d); return d }
test.after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }) })

const git = (cwd, ...args) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8' })

function repoWithHistory(commits) {
  const root = tmp()
  git(root, 'init', '-q')
  for (let i = 0; i < commits; i += 1) {
    fs.writeFileSync(path.join(root, `f${i}.txt`), String(i))
    git(root, 'add', '.')
    git(root, 'commit', '-q', '-m', `c${i}`)
  }
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 't', version: '1.10.0' }))
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify({ spec: 1, project: 't', untilScheme: 'semver', entries: [], tombstones: [] }))
  git(root, 'add', '.')
  git(root, 'commit', '-q', '-m', 'pkg')
  return root
}
const sha = (root, rev) => git(root, 'rev-parse', rev).stdout.trim()
const run = (root, ...args) => spawnSync(process.execPath, [BIN, 'drift', '--root', root, ...args], { encoding: 'utf8' })

test('a state doc at HEAD with the right version passes', () => {
  const root = repoWithHistory(2)
  fs.writeFileSync(path.join(root, 'STATE.md'), `commit: ${sha(root, 'HEAD')}\nversion: 1.10.0\n`)
  const r = run(root, '--state', 'STATE.md')
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.match(r.stdout, /agrees with/)
})

test('a state doc behind HEAD fails once it passes --max-behind', () => {
  const root = repoWithHistory(3)
  const old = sha(root, 'HEAD~2')
  fs.writeFileSync(path.join(root, 'STATE.md'), `commit: ${old}\nversion: 1.10.0\n`)
  const r = run(root, '--state', 'STATE.md', '--max-behind', '1')
  assert.equal(r.status, 1)
  assert.match(r.stdout, /2 commit\(s\) behind HEAD/)
})

test('the same doc passes with a generous --max-behind', () => {
  const root = repoWithHistory(3)
  fs.writeFileSync(path.join(root, 'STATE.md'), `commit: ${sha(root, 'HEAD~2')}\nversion: 1.10.0\n`)
  assert.equal(run(root, '--state', 'STATE.md', '--max-behind', '5').status, 0)
})

test('a version that disagrees with the tree fails', () => {
  const root = repoWithHistory(1)
  fs.writeFileSync(path.join(root, 'STATE.md'), `commit: ${sha(root, 'HEAD')}\nversion: 1.9.0\n`)
  const r = run(root, '--state', 'STATE.md')
  assert.equal(r.status, 1)
  assert.match(r.stdout, /drift-version: STATE\.md/)
  assert.match(r.stdout, /says 1\.9\.0, the tree is at 1\.10\.0/)
})

test('a state doc with no provenance is not checkable, and says so', () => {
  const root = repoWithHistory(1)
  fs.writeFileSync(path.join(root, 'STATE.md'), 'we did some things\n')
  const r = run(root, '--state', 'STATE.md')
  assert.equal(r.status, 1)
  assert.match(r.stdout, /names no commit/)
  assert.match(r.stdout, /names no version/)
})
test('a version longer than a version is not compared as its prefix', () => {
  // The version was the longest version-shaped prefix of the line, so a stone
  // saying `1.2.0.1` was compared as `1.2.0` and agreed with a tree at 1.2.0.
  const root = repoWithHistory(1)
  fs.writeFileSync(path.join(root, 'STATE.md'), `commit: ${sha(root, 'HEAD')}\nversion: 1.2.0.1\n`)
  const r = run(root, '--state', 'STATE.md')
  assert.equal(r.status, 1, r.stdout)
  assert.match(r.stdout, /version "1\.2\.0\.1" is not a version - a stone names one x\.y\.z/)
  // A trailing parenthetical and a leading v are still read as the version.
  for (const line of ['version: 1.2.0 (2026-01-01)', 'version: v1.2.0']) {
    fs.writeFileSync(path.join(root, 'STATE.md'), `commit: ${sha(root, 'HEAD')}\n${line}\n`)
    const ok = run(root, '--state', 'STATE.md', '--version', '1.2.0')
    assert.equal(ok.status, 0, `${line}: ${ok.stdout}`)
  }
})

test('a commit line that names a ref says so, and a bare line names nothing', () => {
  // `commit: HEAD` always agrees with the tree, so it is refused - but the old
  // message ("names no commit") pointed at a line that was there.
  const root = repoWithHistory(2)
  fs.writeFileSync(path.join(root, 'STATE.md'), 'commit: HEAD\nversion: 1.10.0\n')
  const ref = run(root, '--state', 'STATE.md')
  assert.equal(ref.status, 1)
  assert.match(ref.stdout, /names "HEAD" as its commit - a stone names the commit it describes as 7 to 40 hex characters/)
  assert.doesNotMatch(ref.stdout, /names no commit/)
  // A bare line is the other defect, and it must not borrow the next line's
  // word as its value.
  fs.writeFileSync(path.join(root, 'STATE.md'), 'commit:\nversion: 1.10.0\n')
  assert.match(run(root, '--state', 'STATE.md').stdout, /names no commit/)
  fs.writeFileSync(path.join(root, 'STATE.md'), `commit: ${sha(root, 'HEAD')}\nversion:\n1.10.0\n`)
  const bare = run(root, '--state', 'STATE.md')
  assert.equal(bare.status, 1)
  assert.match(bare.stdout, /names no version/)
  assert.doesNotMatch(bare.stdout, /is not a version/)
})

test('drift does not need a registry - a repo with no back.json can still drift', () => {
  const root = repoWithHistory(2)
  fs.rmSync(path.join(root, 'back.json'))
  fs.writeFileSync(path.join(root, 'STATE.md'), `commit: ${sha(root, 'HEAD~1')}\nversion: 1.10.0\n`)
  const r = run(root, '--state', 'STATE.md', '--max-behind', '0')
  assert.equal(r.status, 1, r.stdout + r.stderr)
  assert.match(r.stdout, /1 commit\(s\) behind HEAD/)
  assert.doesNotMatch(r.stderr, /no registry/)
})

test('a stone that names a release candidate matches a tree at that candidate', () => {
  const root = repoWithHistory(1)
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 't', version: '1.10.0-rc.1' }))
  git(root, 'add', '.')
  git(root, 'commit', '-q', '-m', 'rc')
  fs.writeFileSync(path.join(root, 'STATE.md'), `commit: ${sha(root, 'HEAD')}\nversion: 1.10.0-rc.1\n`)
  const r = run(root, '--state', 'STATE.md')
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.match(r.stdout, /agrees with/)
})

test('a stone from a sibling branch is not behind HEAD, it is elsewhere', () => {
  const root = repoWithHistory(1)
  git(root, 'checkout', '-q', '-b', 'side')
  fs.writeFileSync(path.join(root, 'side.txt'), 'x')
  git(root, 'add', '.')
  git(root, 'commit', '-q', '-m', 'side')
  const side = sha(root, 'HEAD')
  git(root, 'checkout', '-q', '-')
  fs.writeFileSync(path.join(root, 'main.txt'), 'y')
  git(root, 'add', '.')
  git(root, 'commit', '-q', '-m', 'main')
  fs.writeFileSync(path.join(root, 'STATE.md'), `commit: ${side}\nversion: 1.10.0\n`)
  const r = run(root, '--state', 'STATE.md')
  assert.equal(r.status, 1, r.stdout + r.stderr)
  assert.match(r.stdout, /is not an ancestor of HEAD - the stone describes a different line of history/)
  assert.doesNotMatch(r.stdout, /agrees with/)
})

test('a state doc in a tree with no version says so instead of inventing 0.0.0', () => {
  const root = repoWithHistory(1)
  fs.rmSync(path.join(root, 'package.json'))
  fs.writeFileSync(path.join(root, 'STATE.md'), `commit: ${sha(root, 'HEAD')}\nversion: 1.10.0\n`)
  const r = run(root, '--state', 'STATE.md')
  assert.equal(r.status, 1, r.stdout + r.stderr)
  assert.match(r.stdout, /and this tree has no version to compare - add package\.json, or pass --version/)
  assert.doesNotMatch(r.stdout, /0\.0\.0/)
})

test('a shallow clone says the history is shallow, not that the commit never existed', () => {
  const origin = repoWithHistory(3)
  const clone = tmp()
  fs.rmSync(clone, { recursive: true, force: true })
  const r0 = git(path.dirname(clone), 'clone', '-q', '--depth', '1', `file://${origin}`, clone)
  assert.equal(r0.status, 0, r0.stderr)
  const old = sha(origin, 'HEAD~2')
  fs.writeFileSync(path.join(clone, 'STATE.md'), `commit: ${old}\nversion: 1.10.0\n`)
  const r = run(clone, '--state', 'STATE.md')
  assert.equal(r.status, 1, r.stdout + r.stderr)
  assert.match(r.stdout, /unknown revision .* - it is not in this tree's history, and this is a shallow clone/)
})
