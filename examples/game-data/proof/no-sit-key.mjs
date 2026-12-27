// The proof `sit-binding` names: the key the tombstone says died is not bound, and
// the file it died in says so. A tombstone with no reader would be a sentence in a
// registry nobody checks.
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../game/ui/keybinds.gd', import.meta.url), 'utf8')
if (/"sit"|KEY_Z/.test(source)) {
  console.error('proof failed: sit is bound again, so the tombstone is wrong')
  process.exit(1)
}
if (!/BACKSTRUCT-TOMBSTONE: sit-binding/.test(source)) {
  console.error('proof failed: the removal site does not record the tombstone')
  process.exit(1)
}
console.log('proof: no sit binding, and the removal site names sit-binding')
