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
  fs.writeFileSync(path.join(root, 'back.json'), JSON.stringify({ spec: 1, project: 't', entries: [], tombstones: [] }))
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
