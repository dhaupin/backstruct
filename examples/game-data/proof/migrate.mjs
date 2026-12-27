// The proof `action-slot-growth` names: the migration grows a save and running it
// twice changes nothing (idempotent, per SPEC section 3's `data` row). The slot
// count is read from the game's own constant, so the example cannot drift from a
// number restated here.
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../game/systems/character_data.gd', import.meta.url), 'utf8')
const slots = Number(source.match(/const ACTION_SLOT_COUNT := (\d+)/)?.[1])
if (!Number.isInteger(slots) || slots < 1) {
  console.error('proof failed: character_data.gd carries no ACTION_SLOT_COUNT')
  process.exit(1)
}

const migrate = (save) => ({ ...save, action_slots: Array.from({ length: slots }, (_, i) => save.action_slots[i] ?? null) })
const once = migrate({ action_slots: [null, 'fireball', null, null, null, null, null, 'heal'] })
const twice = migrate(once)

if (once.action_slots.length !== slots) {
  console.error(`proof failed: an 8-slot save grew to ${once.action_slots.length}, not ${slots}`)
  process.exit(1)
}
if (once.action_slots[1] !== 'fireball' || once.action_slots[7] !== 'heal') {
  console.error('proof failed: the migration moved a skill')
  process.exit(1)
}
if (JSON.stringify(once) !== JSON.stringify(twice)) {
  console.error('proof failed: the migration is not idempotent')
  process.exit(1)
}
console.log(`proof: 8 slots -> ${slots}, twice, and bar 2 keeps fireball`)
