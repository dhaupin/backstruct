# Adoption proposal: synmergia

synmergia already declares its data tree to tresridge (`game/data/relations.json`,
1299 `.tres` records). This is what the same tree looks like under backstruct, run
against a **copy** of the repo at `main` (`dea4cb2`, package version 1.0.0) - nothing
in their tree was changed, and everything below is measured, not imagined.

The three records are the three shapes a content project retires that a CLI never
does: a save that must still open, and two keybindings that died.

## The registry

`back.json`, at the repo root:

```json
{
  "spec": 1,
  "project": "synmergia",
  "untilScheme": "semver",
  "scan": [{ "glob": "game/**/*.gd", "comment": "#" }],
  "entries": [
    {
      "id": "action-slot-growth",
      "kind": "data",
      "what": "save: action_bar_slots of 8",
      "replace": "migrate-action-slots",
      "since": "1.0.0",
      "until": "2.0.0",
      "from": "1.0.0",
      "to": "2.0.0",
      "why": "an older save carries 8 slots while the bar pages 36; get_action_slot answers empty past the end of a shorter save and set_action_slot grows the store to ACTION_SLOT_COUNT on write, so a returning player keeps their bar and the growth is idempotent",
      "owner": "synmergia",
      "proof": "scripts/check_back_compat.mjs",
      "code": ["game/core/schemas/character_data.gd"]
    }
  ],
  "tombstones": [
    {
      "id": "sit-binding",
      "kind": "surface",
      "what": "sit (Z)",
      "replace": "attack (Z)",
      "since": "1.0.0",
      "until": "1.0.0",
      "died": "1.0.0",
      "decision": "Z held a binding nothing read - there is no sit mechanic - and Z is the last free letter in the table, so it went to attack rather than being carried",
      "retiredBy": "synmergia",
      "why": "a player who presses Z and gets nothing has no way to tell a retired binding from a broken one",
      "proof": "scripts/check_back_compat.mjs"
    },
    {
      "id": "emote-binding",
      "kind": "surface",
      "what": "emote (/)",
      "replace": "the typed chat command /emote",
      "since": "1.0.0",
      "until": "1.0.0",
      "died": "1.0.0",
      "decision": "the emote vocabulary is a typed chat command, so the chord was a second spelling of a verb the chat already had",
      "retiredBy": "synmergia",
      "why": "the ledger answers 'what happened to the / key' without a support ticket",
      "proof": "scripts/check_back_compat.mjs"
    }
  ]
}
```

`from`/`to` are the one pair to confirm with the maintainer: the schema that grew is
"8 slots" and the one that ships is 36, and both are dated by game version here. The
`data` kind asks for that pair because a migration is a range, not a date.

## The annotations

One line where the compatibility lives (`code`), and one at each removal site:

```gdscript
# game/core/schemas/character_data.gd, above `const ACTION_SLOT_COUNT: int = 36`
# BACKSTRUCT: action-slot-growth - a save with 8 slots is read empty past its end and grown to 36 on write
```

```gdscript
# game/core/input/keybind_law.gd, above the comment block that already explains them
# BACKSTRUCT-TOMBSTONE: sit-binding -> attack (Z), died 1.0.0
# BACKSTRUCT-TOMBSTONE: emote-binding -> the typed chat command, died 1.0.0
```

The file already says "`sit` (Z) and `emote` (/) lived here and NOTHING read either
one" - the marker goes on that comment rather than in a second place that would have
to be kept in step with it.

## The proof

`scripts/check_back_compat.mjs`. It reads the game's own source instead of restating
36, and it judges the *binding map*, not the whole file, because a comment naming a
retired action is the record and not a binding:

```js
// The proof back.json names. It reads the game's own source instead of restating
// the numbers the registry talks about, so the registry cannot drift from the code
// it claims is there.
import { readFileSync } from 'node:fs'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const fail = (why) => { console.error(`proof failed: ${why}`); process.exit(1) }

const character = read('game/core/schemas/character_data.gd')
if (!/const ACTION_SLOT_COUNT: int = (\d+)/.test(character)) fail('character_data.gd carries no ACTION_SLOT_COUNT')
const slots = Number(character.match(/const ACTION_SLOT_COUNT: int = (\d+)/)[1])
if (slots < 36) fail(`the index space shrank to ${slots}`)
if (!/if slot_index >= action_bar_slots\.size\(\):\s*\n\s*return ""/m.test(character)) {
  fail('get_action_slot no longer answers empty past the end of an older save')
}
if (!/while action_bar_slots\.size\(\) < ACTION_SLOT_COUNT:\s*\n\s*action_bar_slots\.append\(""\)/m.test(character)) {
  fail('set_action_slot no longer grows a shorter save to ACTION_SLOT_COUNT on write')
}

const law = read('game/core/input/keybind_law.gd')
const bound = [...law.matchAll(/"action":\s*"([a-z_0-9]+)"/g)].map((m) => m[1])
for (const dead of ['sit', 'emote']) {
  if (bound.includes(dead)) fail(`${dead} is bound again, so the tombstone is wrong`)
}
if (!/"key_attack": \{"action": "attack", "default": KEY_Z\}/.test(law)) fail("Z is no longer the attack key, so sit-binding's replace is stale")

console.log(`proof: ${slots} slots, an older 8-slot save reads empty past its end and grows on write; sit and emote are unbound`)
```

## What the tool said about that tree

```
$ npx backstruct check
backstruct check: PASS (every entry has a date and a proof, and every code claim matches the tree)

$ node scripts/check_back_compat.mjs
proof: 36 slots, an older 8-slot save reads empty past its end and grows on write; sit and emote are unbound

$ npx backstruct plan
backstruct plan: 0 retirable now, 1 carried
  carried  action-slot-growth data      until 2.0.0     - proof still runs; early death needs --decision (due 2.0.0)

$ npx backstruct trace Z
died sit-binding: sit (Z) -> attack (Z) (died 1.0.0, Z held a binding nothing read - there is no sit mechanic - ...)
```

`page` writes the half a player can read - the "what happened to Z" answer without a
support ticket:

| id | kind | what | replace | died | decision |
| --- | --- | --- | --- | --- | --- |
| `sit-binding` | surface | sit (Z) | attack (Z) | 1.0.0 | ... |
| `emote-binding` | surface | emote (/) | the typed chat command /emote | 1.0.0 | ... |

## Wiring, when they want it

```json
"check:back": "backstruct check && node scripts/check_back_compat.mjs"
```

and one line in the lane that already runs `check:data`. Nothing else moves: the
session guard packs (`packs/public/`) and the tresridge declaration are untouched, and a
`back.json` is one file with no build step.

## Where a content project goes next

- The balance numbers themselves are not compatibility surfaces - a nerf is a change of
  value, not a retirement - so `data/balance/` stays out of the registry.
- A `.tres` family that is *retired* (every record deleted, the schema kept) is a
  `data` record with the migration that folds it into its successor, or an `artifact`
  record if the file is served rather than read.
- A renamed field on a data schema is a `key` record: the old field is still read first,
  and `migration` names the reader - exactly the `music-volume-key` shape in
  `examples/game-data`.
