// backstruct-relations - the law a registry implies that `check` does not run.
//
// `check` judges one record against the tree: its dates, its code claim, its
// proof file. It never compares two records, and SPEC 1 (frozen at 1.0.0)
// orders `since` before `until` and `deprecatedIn` no later than `until` - not
// `deprecatedIn` against `since`. Those are host laws, which is what a pack is:
// the grammar stays frozen and the host layers its own.
//
// A finding carries its own `severity`. tresridge classifies by the finding and
// falls back to ITS vocabulary, so a pack's refusals.json severity is the
// declaration of what the code means, not what the classifier reads.
//
// Two consumers read this module, so it exports one shape twice: tresridge's
// loader reads `checks` (or `rules`), and packstruct's `check` profile reads the
// default export (`packstruct lint --deep`).

const unquote = (v) => (typeof v === 'string' ? v.replace(/^"|"$/g, '') : '')
const field = (r, k) => unquote(r.fields.get(k))

const semver = (v) => {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(v)
  return m ? [+m[1], +m[2], +m[3]] : null
}
const earlier = (a, b) => {
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] < b[i]
  }
  return false
}

const groupBy = (records, key) => {
  const out = new Map()
  for (const r of records) {
    const value = field(r, key)
    if (!value) continue
    const list = out.get(value) ?? []
    list.push(r)
    out.set(value, list)
  }
  return out
}

export const checks = [
  {
    id: 'backstruct/proof-shared',
    code: 'backstruct/proof-shared',
    severity: 'warning',
    scope: 'tree',
    run(ctx) {
      // One finding per record that repeats an earlier claim: the first record
      // to name a proof owns it, and every later one is the duplicate. A
      // warning is printed from `field`/`target` (tresridge's WARN row is an
      // edge row), so those are set rather than a free-form detail.
      const out = []
      for (const [proof, records] of groupBy(ctx.tree.records, 'proof')) {
        if (records.length < 2) continue
        for (const r of records.slice(1)) {
          out.push({
            code: 'backstruct/proof-shared',
            severity: 'warning',
            record: r.file,
            field: 'proof',
            target: proof,
          })
        }
      }
      return out
    },
  },
  {
    id: 'backstruct/decision-shared',
    code: 'backstruct/decision-shared',
    severity: 'warning',
    scope: 'tree',
    run(ctx) {
      const out = []
      for (const [decision, records] of groupBy(ctx.tree.records, 'decision')) {
        if (records.length < 2) continue
        for (const r of records.slice(1)) {
          out.push({
            code: 'backstruct/decision-shared',
            severity: 'warning',
            record: r.file,
            field: 'decision',
            target: decision,
          })
        }
      }
      return out
    },
  },
  {
    id: 'backstruct/replace-equals-what',
    code: 'backstruct/replace-equals-what',
    severity: 'violation',
    scope: 'tree',
    run(ctx) {
      const out = []
      for (const r of ctx.tree.records) {
        const what = field(r, 'what')
        const replace = field(r, 'replace')
        if (!what || !replace || what !== replace) continue
        out.push({
          code: 'backstruct/replace-equals-what',
          severity: 'violation',
          record: r.file,
          detail: `what and replace are both ${what} - a rename to itself carries no replacement`,
        })
      }
      return out
    },
  },
  {
    id: 'backstruct/deprecated-before-since',
    code: 'backstruct/deprecated-before-since',
    severity: 'violation',
    scope: 'tree',
    run(ctx) {
      const out = []
      for (const r of ctx.tree.records) {
        const since = semver(field(r, 'since'))
        const deprecatedIn = semver(field(r, 'deprecatedIn'))
        if (!since || !deprecatedIn || !earlier(deprecatedIn, since)) continue
        out.push({
          code: 'backstruct/deprecated-before-since',
          severity: 'violation',
          record: r.file,
          detail: `deprecatedIn ${field(r, 'deprecatedIn')} is earlier than since ${field(r, 'since')}`,
        })
      }
      return out
    },
  },
]

export const rules = checks

export default { checks, rules }
