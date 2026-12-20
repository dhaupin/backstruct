// examples/demo ships in the npm tarball, so it has to pass the same gates a
// reader's tree does. A demo that only looks right is worse than none.
const { test } = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const BIN = path.join(__dirname, '..', 'bin', 'backstruct.mjs')
const DEMO = path.join(__dirname, '..', 'examples', 'demo')

const run = (cwd, ...args) => spawnSync(process.execPath, [BIN, ...args], { cwd, encoding: 'utf8' })

test('the shipped demo passes check and plan', () => {
  const check = run(DEMO, 'check')
  assert.equal(check.status, 0, check.stdout + check.stderr)
  assert.match(check.stdout, /^backstruct check: PASS/m)

  const plan = run(DEMO, 'plan')
  assert.equal(plan.status, 0, plan.stdout + plan.stderr)
  assert.match(plan.stdout, /1 carried/)
})

test('the shipped proof runs and proves the old spelling', () => {
  const proof = spawnSync(process.execPath, [path.join(DEMO, 'proof.mjs')], { encoding: 'utf8' })
  assert.equal(proof.status, 0, proof.stderr)
  assert.match(proof.stdout, /--old alpha -> alpha/)
})

test('retiring the demo entry fails check until the annotation becomes a tombstone', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-demo-'))
  try {
    fs.cpSync(DEMO, tmp, { recursive: true })
    const retire = run(tmp, 'retire', 'old-flag', '--version', '2.0.0', '--force', '--approver', 'someone else')
    assert.equal(retire.status, 0, retire.stdout + retire.stderr)

    const after = run(tmp, 'check')
    assert.equal(after.status, 1, after.stdout)
    assert.match(after.stdout, /BACKSTRUCT-TOMBSTONE/)

    const src = path.join(tmp, 'src', 'old-flag.mjs')
    fs.writeFileSync(src, fs.readFileSync(src, 'utf8').replace('// BACKSTRUCT:', '// BACKSTRUCT-TOMBSTONE:'))
    const fixed = run(tmp, 'check')
    assert.equal(fixed.status, 0, fixed.stdout + fixed.stderr)
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})
