// Armed coverage: every code this pack declares is proven to fire, and a clean
// tree is proven to stay quiet. packstruct reads this file as the pack's
// armedCoverage; the lane runs it before the lint so a rule that stopped
// matching cannot pass as a clean registry.
//
// The rules read `ctx.tree.records` and each record's `fields` map of raw
// source text, so the fixture builds exactly that - no tresridge import, no
// temporary tree.

import { checks } from '../../index.mjs'

const record = (id, fields) => ({
  id,
  file: `entries/${id}.json`,
  family: 'entries',
  fields: new Map(Object.entries(fields).map(([key, value]) => [key, JSON.stringify(value)])),
})

const run = (code, records) => {
  const check = checks.find((c) => c.code === code)
  if (!check) throw new Error(`no check declares ${code}`)
  return check.run({ tree: { records }, declFamily: new Map() })
}

const cases = [
  {
    code: 'backstruct/proof-shared',
    expect: { field: 'proof', target: 'shared.mjs' },
    records: [
      record('one-thing', { proof: 'shared.mjs' }),
      record('two-thing', { proof: 'shared.mjs' }),
    ],
  },
  {
    code: 'backstruct/decision-shared',
    expect: { field: 'decision', target: 'your-org/your-repo#1' },
    records: [
      record('one-thing', { decision: 'your-org/your-repo#1' }),
      record('two-thing', { decision: 'your-org/your-repo#1' }),
    ],
  },
  {
    code: 'backstruct/replace-equals-what',
    records: [record('one-thing', { what: '--same', replace: '--same' })],
  },
  {
    code: 'backstruct/deprecated-before-since',
    records: [record('one-thing', { since: '1.2.0', deprecatedIn: '1.1.0' })],
  },
]

let failed = 0
for (const { code, records, expect } of cases) {
  const findings = run(code, records)
  const match = (k) => expect?.[k] === undefined || findings[0]?.[k] === expect[k]
  const ok = findings.length === 1 && findings[0].code === code && match('field') && match('target')
  console.log(`armed: ${code} -> ${findings.length} finding(s) ${ok ? 'OK' : 'FAIL'}`)
  if (!ok) failed += 1
}

const clean = [
  record('one-thing', { proof: 'a.mjs', decision: 'your-org/your-repo#1', what: '--old', replace: '--new', since: '1.0.0', deprecatedIn: '1.1.0' }),
  record('two-thing', { proof: 'b.mjs', decision: 'your-org/your-repo#2', what: '--older', replace: '--newer', since: '1.0.0', deprecatedIn: '1.2.0' }),
]
const quiet = checks.flatMap((c) => c.run({ tree: { records: clean }, declFamily: new Map() }))
console.log(`quiet: clean tree -> ${quiet.length} finding(s) ${quiet.length === 0 ? 'OK' : 'FAIL'}`)
if (quiet.length !== 0) failed += 1

if (failed) {
  console.error(`armed coverage: ${failed} case(s) failed`)
  process.exit(1)
}
console.log(`armed coverage: ${cases.length + 1} case(s) pass`)
