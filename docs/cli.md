---
permalink: cli/
layout: default
title: The backstruct CLI
description: check, plan, trace, fixtures, retire, page, drift and release - what each verb reads, what it refuses, and what each exit code means.
nav_order: 2
redirect_from: shell-cli/
---
<!-- BACKSTRUCT: cli-page-rename - the old /shell-cli/ permalink redirects to this page -->

# The backstruct CLI

Every verb takes `--root <dir>` (default `.`) and `--json`. Exit codes are part of the contract: **0 clean, 1 findings, 2 usage or environment**. A verb that finds something wrong exits 1 with a report, because a report is not a crash. The split matters for `retire`: a refusal the tree caused (a proof that still runs, an approver who is also the owner, an entry with no `replace`) exits 1, and a refusal the call caused (no `--version`, an id the registry does not have) exits 2.

`backstruct --help` prints the verbs and flags, one line each, and exits 0 without reading anything.

## The registry verbs

Five verbs read the registry and act on it.

| verb | reads | does |
| --- | --- | --- |
| `check` | `back.json` + the tree | runs the seven gates and names `file:line` for every finding |
| `plan` | `back.json` + the version | lists what is retirable now and what blocks each entry |
| `trace <name>` | `back.json` | answers "what happened to this?" for a live entry or a tombstone |
| `fixtures` | entry `fixtures` | materializes the old version itself and records its digest |
| `retire <id>` | `back.json` + the proof | refuses while the proof still exists, then writes an append-only tombstone |

`retire` needs `--version <the version that removes it>`, and it refuses while the proof file still exists. Overrule it with `--force` only when you have removed the old path, and record why with `--decision <link>`, `--by <who>`, and `--why <sentence>`. Set `--approver <who>` to sign the retirement; the verb refuses when the approver and the owner are the same person.

`check --evidence <dir>` writes the audit bundle: the registry, the fixture receipts, the run's findings, and a `manifest.json` with a sha256 digest per file. Verify it offline with `sha256sum -c SHA256SUMS` in that directory. [Evidence and tombstones](/backstruct/evidence/) explains what the bundle is for.

## The surface verbs

Three verbs render or judge a surface. `page` is the only one that reads the registry; `drift` and `release` judge a document against a tree and need no registry at all.

| verb | reads | does, or refuses |
| --- | --- | --- |
| `page` | `back.json` | writes `back/index.md` and, with `--html` or `--md`, one more surface |
| `drift --state <doc>` | `commit:` and `version:` lines | refuses a state doc that names no commit, is more than `--max-behind` commits behind, or disagrees with the packaged version |
| `release` | `CHANGELOG.md`, `package.json`, `docs/discussions/` | refuses a top heading that names another version, entries left in `Unreleased`, or a version with no announcement |

`drift` is how a point-in-time document stays honest: a stone that cannot name its commit cannot be compared, and one that falls too far behind HEAD is a description of a tree that no longer exists. `release` is how a version stays honest: the package version, the top changelog heading, and the announcement post are three statements of one fact.

## Running it on this repo

```bash
node bin/backstruct.mjs check
node bin/backstruct.mjs plan
node bin/backstruct.mjs trace shell-cli
node bin/backstruct.mjs check --evidence evidence/
```

`check` on a clean tree prints one line: `backstruct check: PASS (every entry has a date, a code claim, and a proof)`. On a finding it prints one line per finding, sorted by place and then by gate, so two runs over the same tree produce the same bytes.

## The gates

`back-dates`, `back-code`, `back-proof`, `back-target`, `back-silent-alias`, `back-order`, and `back-tombstone` are the registry gates. `back-fixture` verifies a materialized artifact against its receipt. `drift-*` and `release-*` belong to the two receipt verbs. [The gates](/backstruct/gates/) has the exact semantics and the message each one prints.

Two of them are worth explaining here, because they are the ones that fire on a project that thinks it is healthy:

- **`back-code`** runs in both directions. An entry with no annotation fails, and an annotation with no entry fails. A registry that drifts from the code in either direction is a registry that lies.
- **`back-tombstone`** refuses a retired thing with no `died` version or no `replace`. A tombstone that cannot say what took its place is not a tombstone, it is a hole with a label.

## Offline

`fixtures` writes a receipt with the artifact's digest, and `check` verifies that receipt without touching the network. An airgapped tree can prove what it carries; only materializing a new fixture needs a registry.

An empty registry passes. That is deliberate: the format asks only for what a new project can honestly say on day one, which is the only day anyone ever adopts a tool like this.

## What it will not do

It will not delete your legacy for you, and it will not decide what is safe to remove. `retire` refuses while the proof still exists, because **you cannot retire what something still proves is alive** - and when you overrule it, it writes a tombstone naming the version it died in, so the next person finds an answer instead of a 404.

Read [the registry file](/backstruct/registry/) for the grammar, or the [/back](/backstruct/back/) page for this project's own inventory.
