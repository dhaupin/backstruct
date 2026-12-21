# backstruct-relations

A [tresridge](https://github.com/dhaupin/tresridge) pack (packstruct v1) that lints the law a backstruct registry implies but `check` does not run.

## Why this exists

`backstruct check` judges one record against the tree: its dates, its code claim, its proof file. It never compares two records with each other, and SPEC 1 (frozen at 1.0.0) orders `since` before `until` and `deprecatedIn` no later than `until` - it says nothing about `deprecatedIn` against `since`. Those are host laws. A pack is where a host keeps its own law without touching the grammar.

The split is deliberate: `check` stays the tool's job, and this pack never re-implements one of its seven gates. Every code below is a check `check` does not make.

## The codes

| code | severity | refuses |
| --- | --- | --- |
| `backstruct/proof-shared` | warning | two records name the same proof file, so one proof stands for two claims |
| `backstruct/decision-shared` | warning | two tombstones carry the same decision link, so one argument closes two deaths |
| `backstruct/replace-equals-what` | violation | `replace` names the same thing as `what` - a rename to itself |
| `backstruct/deprecated-before-since` | violation | `deprecatedIn` is earlier than `since` - deprecated before it arrived |

The two warnings are judgement calls on purpose: one proof can legitimately cover two aliases of the same flag, and one decision can close two records that died together. They report, they do not fail the run. The two violations are contradictions that no registry should ship.

## Run it

```bash
npm run lint:relations                     # project + lint, the same thing CI runs
npm run lint:relations -- path/to/back.json
npm run lint:relations -- --json           # tresridge's own result shape
```

Underneath, three steps that are also runnable by hand:

```bash
node packs/public/backstruct-relations/project.mjs back.json "$TMPDIR/tree"
node node_modules/tresridge/bin/cli.mjs lint "$TMPDIR/tree" \
  --decl   "$TMPDIR/tree.relations.json" \
  --reader packs/public/backstruct-relations/reader.mjs \
  --packs  packs/public
node packs/public/backstruct-relations/test/fixtures/run.mjs   # armed coverage
```

Exit is tresridge's: `0` clean, `1` findings, `2` usage.

## Why a projection

A family is a directory and an id is a filename stem; `back.json` is one file holding every record. So `project.mjs` writes one file per record, named by its id, into a temporary directory **at lint time**, plus the declaration beside it - a family is only a family if its directory holds records, so the declaration is derived with the tree rather than kept as a file that can name an empty one. Nothing is committed: there is no second copy of the registry to drift from the first.

When tresridge grows a reader for a family that lives in one file, the projection retires and `--reader` points at that reader instead. The pack's rules do not change.

## What ships where

`tresridge` is a **devDependency** here, exactly like `packstruct` and `poststruct`: the lane cannot run without it, so the pin is declared and `npm ci` is the whole install. The published `backstruct` package still has zero runtime dependencies - `dependencies` is empty, and nothing in `bin/` imports this pack.

`implements: packstruct@1`, `requires: ["tres-tree"]`, and `armedCoverage` points at `test/fixtures/run.mjs`, which proves every code above fires and that a clean tree stays quiet.
