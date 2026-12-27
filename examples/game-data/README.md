# game-data

A game's data tree, adopted: the three shapes a content project runs into, each
one a record rather than a note in a changelog.

- **`action-slot-growth`** (`data`) - a save schema that moved. The old save is
  read and grown to `ACTION_SLOT_COUNT`, and `proof/migrate.mjs` runs the
  migration twice to show it is idempotent, which is the requirement the `data`
  kind adds.
- **`music-volume-key`** (`key`) - a settings key that moved under one audio
  dictionary. The old key is still read first, so a returning player keeps their
  mix; `migration` names the code that reads it.
- **`sit-binding`** (a tombstone) - a keybinding that was authored with nothing
  reading it. It is recorded as dead with the reason, the version it died at and
  the file it died in, and `proof/no-sit-key.mjs` fails if the binding ever comes
  back without the record changing.

Run it the way a reader would:

    cd examples/game-data
    npx backstruct check
    npx backstruct plan
    npx backstruct page --md ../out.md

The tree is complete: `check` reads the annotations in the `.gd` files, the
proofs run, and `plan` says which records are still carried.
