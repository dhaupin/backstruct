// The reader tresridge needs to lint a backstruct projection: one JSON file,
// one record. tresridge ships this pair as `--reader json` from its next cut;
// until that lands on npm, a host that wants a JSON tree lints with this.
//
// Values are RAW SOURCE TEXT, quotes included (`'"zn_a"'`), because that is
// what the `.tres` parser yields and what the id scanner reads. A reader that
// returns bare strings parses fine, finds no quoted values, and reports zero
// edges - a clean run over a tree full of them.

import { readFileSync, readdirSync } from 'node:fs'
import { join, extname, basename } from 'node:path'

const SKIP = new Set(['node_modules', '.git'])

const walk = (root) => {
  const out = []
  const visit = (dir) => {
    let items
    try {
      items = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const item of items) {
      const full = join(dir, item.name)
      if (item.isDirectory()) {
        if (!SKIP.has(item.name) && !item.name.startsWith('.')) visit(full)
      } else if (extname(item.name) === '.json') {
        out.push(full)
      }
    }
  }
  visit(root)
  return out.sort()
}

const nestedOf = (value) => {
  const inner = new Map()
  const collect = (candidate) => {
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return
    for (const [key, val] of Object.entries(candidate)) {
      if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(key)) continue
      const list = inner.get(key) ?? []
      list.push(JSON.stringify(val))
      inner.set(key, list)
    }
  }
  if (Array.isArray(value)) for (const item of value) collect(item)
  else collect(value)
  return inner
}

const unreadable = (stem) => ({
  id: stem,
  idDeclared: false,
  scriptClass: '',
  fields: new Map(),
  nested: new Map(),
  unparseable: true,
})

const parse = (file) => {
  const stem = basename(file, extname(file))
  let doc
  try {
    doc = JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return unreadable(stem)
  }
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return unreadable(stem)

  const fields = new Map()
  const nested = new Map()
  for (const [key, value] of Object.entries(doc)) {
    fields.set(key, JSON.stringify(value))
    const inner = nestedOf(value)
    if (inner.size) nested.set(key, inner)
  }
  const declared = typeof doc.id === 'string' ? doc.id : undefined
  return {
    id: declared ?? stem,
    idDeclared: declared !== undefined,
    scriptClass: '',
    fields,
    nested,
  }
}

export const reader = { name: '.json', ext: '.json', walk, parse }

export default reader
