---
permalink: start/
layout: default
title: The life of an entry
description: One flag from carried to tombstoned - the record, the deadline that passes, the refusal that catches it, and the tombstone that answers the next person. Every command below was run; the output is what it printed.
nav_order: 8
---

# The life of an entry

[How to adopt it](/backstruct/how/) takes an empty registry to a green check. This page is the rest of the story: one entry from the day it is written to the day it dies, with the output of every command. The project is called `acme-cli` and it carries one flag.

## Day one: the record

A flag kept for one release, written down with the date it dies and the file that proves it still works:

```json
{
  "id": "quiet-flag",
  "kind": "surface",
  "what": "--quiet",
  "replace": "--silent",
  "since": "1.0.0",
  "until": "2.0.0",
  "deprecatedIn": "1.4.0",
  "why": "one spelling for one idea",
  "proof": "proofs/quiet-flag.mjs",
  "code": [],
  "owner": "@you"
}
```

`proofs/quiet-flag.mjs` is one file that fails when the alias stops working:

```js
export const proof = "--quiet is an alias of --silent"
```

```bash
npx backstruct check
```

```text
backstruct check: PASS (every entry has a date and a proof, and every code claim matches the tree)
```

## The question a maintainer asks

```bash
npx backstruct plan
```

```text
backstruct plan: 0 retirable now, 1 carried
  carried  quiet-flag surface   until 2.0.0     - proof still runs; early death needs --decision (due 2.0.0)
```

Nothing is retirable while the version is under the deadline, and the row says what it is waiting for. `trace` answers the other question - who still touches the name, and where it went:

```bash
npx backstruct trace -- --quiet
```

```text
live quiet-flag: --quiet -> --silent until 2.0.0 [what]
```

The `--` is not decoration. A name from the registry can begin with `--`, so it goes after the separator or the CLI reads it as one of its own flags and refuses by name:

```text
backstruct: unknown flag --quiet - `backstruct --help` lists the flags; a name from the registry that begins with -- goes after the separator: backstruct trace -- --quiet
```

## The day the deadline passes

`package.json` moves to `2.0.0`, and the registry is now making a claim the tree cannot keep:

```bash
npx backstruct check
```

```text
back-dates: back.json:quiet-flag: until 2.0.0 passed (at 2.0.0) with no decision
backstruct check: 1 finding(s) across 1 gate(s)
```

Exit 1. This is the anti-graveyard rule: the date passed and nothing recorded a decision, so the entry has become the thing the tool exists to prevent - legacy nobody decided to keep. There are two honest answers. Move the date with a `decision` (you are carrying it longer, on the record), or retire it.

## Retiring it

`retire` refuses while the proof still exists:

```bash
npx backstruct retire quiet-flag --version 2.0.0 --decision "your-org/acme-cli#42" --approver @reviewer
```

```text
backstruct: proof proofs/quiet-flag.mjs still exists - the old path is still exercised; delete the proof first, or --force
```

You cannot retire what something still proves is alive. Delete the proof - the alias is gone, so the test that exercised it goes with it - and run the same command again:

```text
backstruct retire: quiet-flag died at 2.0.0; tombstone written
  next: leave BACKSTRUCT-TOMBSTONE: quiet-flag -> --silent, died 2.0.0 where the code was, and a stub at the old URL
```

| flag | what it records |
| --- | --- |
| `--version` | the version that removes it; required, because a tombstone without a death is a rumour |
| `--decision` | the link that decided it |
| `--approver` | who signed it - and it refuses when the approver is the owner |

What it wrote:

```json
{
  "id": "quiet-flag",
  "kind": "surface",
  "what": "--quiet",
  "replace": "--silent",
  "since": "1.0.0",
  "until": "2.0.0",
  "died": "2.0.0",
  "decision": "your-org/acme-cli#42",
  "retiredBy": "@you",
  "approver": "@reviewer",
  "proof": "proofs/quiet-flag.mjs",
  "why": "one spelling for one idea"
}
```

`retiredBy` is the entry's owner; `approver` is somebody else. That separation is the point: the person who carried the flag does not also sign its death, and the tombstone is the receipt that somebody did.

## After the death

```bash
npx backstruct check
npx backstruct plan
```

```text
backstruct check: PASS (every entry has a date and a proof, and every code claim matches the tree)
backstruct plan: 0 retirable now, 0 carried
```

And the human surface, generated from the registry rather than written by hand:

```bash
npx backstruct page --md BACK.md
```

```text
backstruct page: wrote back/index.md
backstruct page: wrote BACK.md
backstruct page: 0 carried, 1 tombstones
```

## The evidence bundle

A green check is a claim. The bundle is the proof of the claim, and it verifies offline:

```bash
npx backstruct check --evidence .backstruct/audit
```

```text
backstruct evidence: wrote .backstruct/audit (4 file(s); verify with `cd .backstruct/audit && sha256sum -c SHA256SUMS`)
backstruct check: PASS (every entry has a date and a proof, and every code claim matches the tree)
```

## In CI

Two lines, and the second one is only for a release:

```yaml
- run: npx backstruct check
- run: npx backstruct release      # version vs its changelog entry and announcement
```

`check` exits 1 on findings, so a registry that has drifted cannot ship. `release` refuses a version with no dated changelog entry and no announcement post. Both are offline and take no credentials - which is why they belong in the lane that runs on every push.

## Where this goes next

- [The registry file](/backstruct/registry/): every field, and the seven kinds.
- [The gates](/backstruct/gates/): every refusal, the message it prints, and the exit code.
- [Evidence and tombstones](/backstruct/evidence/): receipts, decisions, and separation of duties.
- [The CLI](/backstruct/cli/): every verb, flag, and exit code.
