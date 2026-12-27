---
title: How to adopt it
description: Install it, write the registry, annotate the code you carry, and gate it in CI - one command per step, and the receipt each one prints.
nav_order: 6
---

Four steps take an empty registry to a green check. Each one is a command, and each one prints something you can read as a receipt.

## 1. Install it

```bash
npm i -D backstruct
npx backstruct check
```

The package has no dependencies; the whole tool is one file plus Node 20. It is [on npm as `backstruct`](https://www.npmjs.com/package/backstruct), and a clone runs the same verb without the install: `node bin/backstruct.mjs check`.

The first run needs a `back.json`, so it will tell you that none exists. That is the receipt: the tool fails at cause, naming the file it wanted.

## 2. Write the smallest registry

```json
{
  "spec": 1,
  "project": "my-tool",
  "untilScheme": "semver",
  "scan": [{ "glob": "bin/**/*.mjs", "comment": "//" }],
  "entries": [],
  "tombstones": []
}
```

```bash
npx backstruct check
```

The receipt is `backstruct check: PASS (every entry has a date and a proof, and every code claim matches the tree)`. An empty registry passes on purpose: the format asks only for what a project can honestly say on day one, and an empty file is honest.

## 3. Record one thing you already carry

Pick the thing you know is legacy: a flag kept for one customer, a page that moved, a config key nobody writes any more. Write it down, then annotate the code.

```json
{
  "id": "profile-flag",
  "kind": "surface",
  "what": "--profile <name>",
  "replace": "--preset <name>",
  "since": "1.10.0",
  "until": "2.0.0",
  "deprecatedIn": "1.10.0",
  "why": "the preset frame replaced the profile enum; the flag stays readable for one minor",
  "proof": "tests/presets.test.cjs",
  "code": ["bin/tool.mjs:612"],
  "owner": "@you"
}
```

```js
// BACKSTRUCT: profile-flag - reads --profile as --preset until 2.0.0
```

```bash
npx backstruct check
```

Both halves have to agree before this passes. If the entry exists and the annotation does not, the gate names the entry and the line it expected. If the annotation exists and the entry does not, the gate names the annotation. Add the proof file for the same reason: an entry with no runnable proof is a rumour.

## 4. Gate it

```bash
npx backstruct check          # in CI, on every push
npx backstruct plan           # in the weekly review
npx backstruct fixtures       # on a schedule, where a registry is reachable
npx backstruct retire <id> --version <next> --decision <link>
```

`check` is the gate CI calls, and it exits 1 on findings, so a registry that has drifted cannot ship. `plan` answers the question a maintainer asks: what can I delete this week, and what blocks each item. `fixtures` materializes the old versions and writes a receipt per artifact, so the compatibility claim is tested instead of asserted. `retire` is the only verb that writes the registry, and it refuses while the proof still exists.

## When it refuses

A refusal names a file and a line, and it says what it wanted:

```text
back-dates: back.json:profile-flag: until 1.9.0 passed (at 2.0.0) with no decision
back-code: bin/tool.mjs:88: BACKSTRUCT: profile-flag has no entry
back-proof: back.json:ledger-rename: proof tests/ledger.test.cjs not found
back-target: back.json:cli-page-move: replace "docs/cli.md" is itself retired
```

The first is the anti-graveyard rule working: the date passed, and nothing recorded a decision to keep carrying it. The second is the registry drifting from the code. The third is a proof that stopped existing. The fourth is a chain forming, where a replacement was itself replaced.

Fix the cause, not the message. Move the date with a `decision` in the same commit, add the entry or delete the annotation, restore the proof, or point the replacement at the current name.

## The first month

Do not try to inventory the whole tree. Add one entry per release, starting with the thing that cost you time this week. The registry stays small because `retire` is the other half of the habit: an entry that dies leaves a tombstone, not a row that stays forever.

A registry of three honest entries is worth more than a `DEPRECATED.md` with forty, because the three are checked on every push and the forty are checked by nobody.

The rest of the story is [the life of an entry](https://docs.creadev.org/backstruct/start/): one flag from carried to tombstoned, with the output of every command. Or start from [why backstruct exists](/why/), read [the registry file](https://docs.creadev.org/backstruct/registry/) for the field-by-field reference, and take the shapes around it from [the recipes](https://docs.creadev.org/backstruct/recipes/): a moved path, a moved key, an aliased value, and a code claim.
