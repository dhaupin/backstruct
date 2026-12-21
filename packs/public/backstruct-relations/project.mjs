// Projects a back.json into the record tree tresridge reads: one file per
// record, named by its id, because a family is a directory and an id is a
// filename stem. Derived at lint time and never committed, so there is no
// second copy of the registry to drift.
//
// It also writes the declaration beside the tree (`<out-dir>.relations.json`),
// because a family tresridge sees is a directory that holds records: declaring
// one the projection did not write is `name-dir-mismatch`, and an empty family
// is not a family. The registry has no id-edges today, so the declaration
// carries families and no edges.
//
// Usage: node project.mjs <back.json> <out-dir>

import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const [registry, out] = process.argv.slice(2)
if (!registry || !out) {
  console.error('usage: node project.mjs <back.json> <out-dir>')
  process.exit(2)
}

const ID = /^[a-z][a-z0-9-]{2,40}$/
const doc = JSON.parse(readFileSync(registry, 'utf8'))
const families = ['entries', 'tombstones']

rmSync(out, { recursive: true, force: true })
const declared = []
let total = 0
for (const family of families) {
  const records = doc[family] ?? []
  if (records.length === 0) continue
  mkdirSync(join(out, family), { recursive: true })
  declared.push({ key: family, schema: '', idPrefix: '' })
  for (const record of records) {
    if (!ID.test(record.id ?? '')) {
      console.error(`project: ${family}: id ${JSON.stringify(record.id)} is not a filename-safe id`)
      process.exit(2)
    }
    writeFileSync(join(out, family, `${record.id}.json`), JSON.stringify(record, null, 2) + '\n')
    total += 1
  }
}
const declaration = `${out}.relations.json`
writeFileSync(declaration, JSON.stringify({ schemaVersion: 1, families: declared, edges: [] }, null, 2) + '\n')
console.log(`project: ${total} record(s) in ${declared.length} famil(ies) -> ${out}`)
