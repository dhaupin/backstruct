---
permalink: recipes/
layout: default
title: Recipes
description: The eight things a project actually does with a registry - retire a flag, move a path, move a key, alias a value, prove a code claim, watch the calendar, answer who still uses a name, and judge an evidence bundle somebody sent you - plus a worked adoption on a game's data tree.
---

# Recipes

Every recipe below is a real registry and a real run. The tree is a two-file
`acme-cli` with one rule pair - `src/**` scanned as `//` comments, `docs/**` as
`<!--` - and the output is verbatim.

The full walkthrough of a single flag, from its record to its tombstone, is
[the life of an entry](/backstruct/start/). These are the shapes around it.

## 1. Retire a flag

The common case, and the one with the most to say. A flag that a user types:

```json
{
  "id": "profile-flag",
  "kind": "surface",
  "what": "--profile <name>",
  "replace": "--preset <name>",
  "since": "1.10.0",
  "until": "2.0.0",
  "deprecatedIn": "1.10.0",
  "why": "presets are the one way to name a configuration",
  "proof": "tests/presets.test.cjs#the old flag still parses",
  "code": ["bin/tool.mjs"],
  "owner": "@you"
}
```

`surface` is the kind that adds `deprecatedIn`: the version the warning started,
which is what makes `since` and `deprecatedIn` two different questions. The walk
- the warning, the deadline, the refusal, the tombstone - is
[the life of an entry](/backstruct/start/).

## 2. Move a docs path

A page that moves keeps answering at its old address. The kind is `rename`, and
the old path is still in the tree:

```json
{
  "id": "cli-page-move",
  "kind": "rename",
  "what": "docs/cli.md",
  "replace": "docs/reference/cli.md",
  "since": "1.6.0",
  "until": "3.0.0",
  "why": "the reference section groups every command page under one directory",
  "proof": "test/links.test.mjs",
  "owner": "@acme/docs"
}
```

The stub at the old path carries the claim, so the entry and the tree agree:

```text
<!-- BACKSTRUCT: cli-page-move -->
# CLI

The old path. Redirects to the reference page.
```

`back-target` refuses a `replace` that is itself retired. That is the chain a
moved link follows when nobody checks: the new path moves again, the stub points
at a stub, and the second hop is a name nobody serves.

## 3. Move a config key

A key that changed shape needs the code that reads the old one, and the kind is
`key`:

```json
{
  "id": "legacy-timeout-key",
  "kind": "key",
  "what": "timeout",
  "replace": "request.timeoutMs",
  "migration": "src/config/migrate.mjs",
  "since": "1.4.0",
  "until": "2.0.0",
  "why": "one timeout per request, not one per client",
  "proof": "test/config.test.mjs",
  "owner": "@acme/core"
}
```

`back-proof` refuses a `key` with no `migration`, because a renamed key with
nothing reading the old shape is a config that silently stops working. `replace:
null` is allowed: a key that is being deleted, not moved, has no new name.

## 4. Alias a value-shaped name

A preset, a config value, anything a user writes that is not a flag: it may keep
resolving, and the record says so.

```json
{
  "id": "preset-compact",
  "kind": "alias",
  "what": "--tight",
  "replace": "--compact",
  "resolves": true,
  "userFacing": true,
  "since": "1.5.0",
  "until": "2.0.0",
  "why": "the preset was renamed when the output format changed",
  "proof": "test/presets.test.mjs",
  "owner": "@acme/cli"
}
```

`resolves` is a claim, not a default. A flag may resolve and warn; so may a name
the entry marks `userFacing: true`. An owned name that resolves silently is
refused, because a silent alias is a permanent second name - the old name was
supposed to fail and say what replaced it.

## 5. Prove a code claim

An entry that names `code` claims the annotation is in the tree, and `back-code`
runs in both directions: an entry with no annotation is a finding, and an
annotation with no entry is a finding.

```json
{
  "id": "preset-compact",
  "code": ["src/presets.mjs"]
}
```

```text
// BACKSTRUCT: preset-compact
```

A `code` location may be a directory, which is how a fixture tree or a shell
script carries a claim without a scan glob reaching it. A location that is a
symlink is its own finding: the scan reads real files and does not follow links,
so the annotation behind one is invisible.

## 6. Watch the calendar in CI

`check` answers "is anything overdue", and it is the gate to run on every push.
A deadline that passed with no decision is a finding, not a warning:

```text
$ backstruct check --version 2.1.0
back-dates: back.json:legacy-timeout-key: until 2.0.0 passed (at 2.1.0) with no decision
back-dates: back.json:preset-compact: until 2.0.0 passed (at 2.1.0) with no decision
backstruct check: 2 finding(s) across 1 gate(s)
```

`plan` answers a different question - what can be retired *now* - and names the
blocker for each item:

```text
$ backstruct plan --version 2.1.0
backstruct plan: 0 retirable now, 3 carried
  carried  cli-page-move      rename    until 3.0.0     - proof still runs; early death needs --decision (due 3.0.0)
  carried  legacy-timeout-key key       until 2.0.0     - proof still runs
  carried  preset-compact     alias     until 2.0.0     - proof still runs
```

Both are true at once, and that is the design: the entry is overdue *and* it
cannot be retired while its proof still runs. The fix is to delete the proof
first, which is a decision about the tree, not a flag.

For a CI job that keeps the receipt, add `--evidence`:

```bash
backstruct check --evidence out/audit --json
```

The bundle carries `back.json`, `manifest.json`, `report.json`, and
`SHA256SUMS`, so a run can be re-read later without the tree. Exit codes are the
contract: `0` clean, `1` findings, `2` a refusal (a registry the loader will not
read, or a usage error).

## 7. Answer "who still uses this?"

Before retiring anything, ask what still points at it:

```text
$ backstruct trace -- --tight
live preset-compact: --tight -> --compact until 2.0.0 [what]

$ backstruct trace timeout
live legacy-timeout-key: timeout -> request.timeoutMs until 2.0.0 [id, what, replace, why]
```

A name that begins with `--` goes after the separator, or the CLI reads it as a
flag. The bracketed list is which fields the name matched: `[what]` means only
the old name; `[id, what, replace, why]` means the name appears in four places in
the record.

## 8. Judge an evidence bundle somebody sent you

A CI run hands you `out/audit` - or a colleague does, from a branch you have never checked out. The bundle documents itself: `cd out/audit && sha256sum -c SHA256SUMS` proves the files are the ones `manifest.json` names.

That is all it proves. A digest binds bytes to bytes, so a report edited to `ok: true` with its digests recomputed passes clean:

```text
$ cd out/audit && sha256sum -c SHA256SUMS
back.json: OK
report.json: OK
manifest.json: OK
```

`verify` judges the claim instead of the bytes. It re-runs `check` in a fresh process, dated to the bundle's own day, and compares finding for finding:

```text
$ backstruct verify out/audit
bundle-rerun: report.json: the second run found 1 finding(s), the bundle records 0
bundle-rerun: report.json: the second run says ok=false, the bundle says ok=true
backstruct verify: 2 finding(s)
```

On a bundle the tool just wrote, the same command says what it can support - *reproduced*, never *authentic*:

```text
$ backstruct verify out/audit
backstruct verify: out/audit - 3 file(s), digests agree, report reproduced (1 finding(s), dated 2026-12-22)
```

The bundle's own date is the date it is re-judged with, because dueness moves with the clock: a bundle from yesterday re-judged today would differ for a reason that is not a defect. It also refuses a bundle whose registry, fixture receipt or version no longer matches the tree (`bundle-drift` - cut a fresh one), a file the bundle holds but does not list (`bundle-stray`), and a report with no readable date. A tree whose receipts live in a custom `--dir` must be verified with the same `--dir`.

What `verify` cannot do is authenticate. There is no signature and no trust anchor in the loop, so a bundle carried to a machine that does not hold the tree is refused rather than pronounced clean, and a bundle that agrees with this tool's run is a bundle that agrees with this tool's run. If the question is *who* produced it, the answer is a signature, and backstruct does not have one.

## The registry refuses what it cannot scan

`scan` is declared, not inferred, and it takes exactly two fields:

```json
"scan": [
  { "glob": "src/**", "comment": "//" },
  { "glob": "docs/**", "comment": "<!--" }
]
```

A rule that says `include` instead of `glob` is refused at load:

```text
backstruct: back.json: scan[0]: unknown field "include" - the fields are the ones in SPEC 1 section 2 and https://docs.creadev.org/backstruct/registry/
```

That is the point of declaring the scan rather than guessing it: a rule the tool
cannot read is a glob nobody scans, and a tree nobody scans reports clean.

## Which verb answers which question

| question | verb |
| --- | --- |
| Is anything overdue, unproven, or unannotated? | `check` |
| What can I retire now, and what blocks the rest? | `plan` |
| Who still names this? | `trace` |
| Remove an entry and leave a tombstone | `retire` |
| Materialize an old version and record its receipt | `fixtures` |
| Publish the registry as a page | `page` |
| Compare a state document with this tree | `drift` |
| Check a version against its notes and announcement | `release` |
| Judge an evidence bundle somebody sent you | `verify` |

## A worked adoption: a game's data tree

A content project retires things that are not flags. A save schema grows, a
settings key moves under one dictionary, a keybinding is authored with nothing
reading it and dies. Each one is a promise to a player, so each one is a record
rather than a line in a changelog that scrolls away.

`examples/game-data` is a complete tree in the tarball: a `back.json`, three
records, two proofs, and the `.gd` files the records annotate. Run it as a reader
would:

```bash
cd examples/game-data
npx backstruct check
# backstruct check: PASS (every entry has a date and a proof, and every code claim matches the tree)
npx backstruct plan
# backstruct plan: 0 retirable now, 2 carried
#   carried  action-slot-growth data      until 2.0.0     - proof still runs; early death needs --decision (due 2.0.0)
#   carried  music-volume-key   key       until 2.0.0     - proof still runs; early death needs --decision (due 2.0.0)
```

Three shapes carry it:

```json
{ "id": "action-slot-growth", "kind": "data", "what": "save-schema@1",
  "replace": "migrate-action-slots", "from": "0.9.0", "to": "1.0.0",
  "since": "0.9.0", "until": "2.0.0" }
{ "id": "music-volume-key", "kind": "key", "what": "settings.music_volume",
  "replace": "settings.audio.music", "migration": "game/save/settings.gd" }
{ "id": "sit-binding", "kind": "surface", "what": "sit (Z)", "died": "1.1.0",
  "replace": "no replacement - there is no sit mechanic", "decision": "..." }
```

The `data` row is the one a content project needs and a CLI never does: the schema
moved, and the old save must still open. That is why the kind asks for `from`/`to`
and why its proof has to run the migration twice - a migration that grows a save
on every read is a save that grows on every read. The example's proof reads
`ACTION_SLOT_COUNT` out of the game's own source instead of restating the number,
because a proof that mirrors a constant is a second copy of the law and drifts
from the first.

`page` writes the player-facing half, and `trace` answers the support question:

```bash
npx backstruct page --md page.md
# | `action-slot-growth` | data | save-schema@1 | migrate-action-slots | 2.0.0 | ... |
# | `sit-binding` | surface | sit (Z) | no replacement - there is no sit mechanic | 1.1.0 | ... |
npx backstruct trace sit
# died sit-binding: sit (Z) -> no replacement - there is no sit mechanic (died 1.1.0, ...)
```

Annotate the code where the compatibility lives, not where the record is written:

```gdscript
# BACKSTRUCT: action-slot-growth - an old save is grown to ACTION_SLOT_COUNT on read
```

and mark a removal site so the next reader finds the decision:

```gdscript
# BACKSTRUCT-TOMBSTONE: sit-binding -> no replacement, died 1.1.0
```

`check` refuses an annotation that names a retired id, an entry with no proof, and
a proof path that is not there. What it cannot judge is whether a claim is *true* -
that is the proof's job, which is why the proof has to fail when the old shape
stops working.
