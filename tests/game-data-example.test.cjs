// examples/game-data ships in the npm tarball as the adoption path for a content
// project - a save schema that grew, a settings key that moved, a keybinding that
// died - so it is held to the gates a reader's tree is held to, plus the one the
// `data` kind adds: the migration must be idempotent, and its proof must prove it.
const { test } = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const BIN = path.join(__dirname, '..', 'bin', 'backstruct.mjs')
const TREE = path.join(__dirname, '..', 'examples', 'game-data')

const run = (cwd, ...args) => spawnSync(process.execPath, [BIN, ...args], { cwd, encoding: 'utf8' })
const copyTree = () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-game-data-'))
  fs.cpSync(TREE, tmp, { recursive: true })
  return tmp
}

test('the game-data tree passes check and names both carried records', () => {
  const check = run(TREE, 'check')
  assert.equal(check.status, 0, check.stdout + check.stderr)
  assert.match(check.stdout, /^backstruct check: PASS/m)

  const plan = run(TREE, 'plan')
  assert.equal(plan.status, 0, plan.stdout + plan.stderr)
  assert.match(plan.stdout, /2 carried/)
  assert.match(plan.stdout, /action-slot-growth data/)
  assert.match(plan.stdout, /music-volume-key {3}key/)
})

test('the game-data proofs run: the migration is idempotent and sit is gone', () => {
  for (const proof of ['migrate.mjs', 'no-sit-key.mjs']) {
    const out = spawnSync(process.execPath, [path.join(TREE, 'proof', proof)], { encoding: 'utf8' })
    assert.equal(out.status, 0, `${proof}: ${out.stderr}`)
  }
  const migrate = spawnSync(process.execPath, [path.join(TREE, 'proof', 'migrate.mjs')], { encoding: 'utf8' })
  assert.match(migrate.stdout, /8 slots -> 36, twice/)
})

test('the page names what is carried and what died', () => {
  const tmp = copyTree()
  try {
    const page = run(tmp, 'page', '--md', 'page.md')
    assert.equal(page.status, 0, page.stdout + page.stderr)
    const md = fs.readFileSync(path.join(tmp, 'page.md'), 'utf8')
    assert.match(md, /## Carried/)
    assert.match(md, /## Tombstones/)
    assert.match(md, /`sit-binding` \| surface \| sit \(Z\)/)
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test('a tombstone whose annotation comes back as a live claim fails check', () => {
  const tmp = copyTree()
  try {
    const src = path.join(tmp, 'game', 'ui', 'keybinds.gd')
    fs.writeFileSync(src, fs.readFileSync(src, 'utf8').replace('# BACKSTRUCT-TOMBSTONE:', '# BACKSTRUCT:'))
    const after = run(tmp, 'check')
    assert.equal(after.status, 1, after.stdout)
    assert.match(after.stdout, /sit-binding/)
    assert.match(after.stdout, /retired|tombstone/i)
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test('a migration proof fails when the constant it reads is gone', () => {
  const tmp = copyTree()
  try {
    const src = path.join(tmp, 'game', 'systems', 'character_data.gd')
    fs.writeFileSync(src, fs.readFileSync(src, 'utf8').replace('const ACTION_SLOT_COUNT := 36', ''))
    const proof = spawnSync(process.execPath, [path.join(tmp, 'proof', 'migrate.mjs')], { encoding: 'utf8' })
    assert.equal(proof.status, 1, proof.stdout)
    assert.match(proof.stderr, /carries no ACTION_SLOT_COUNT/)
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})
