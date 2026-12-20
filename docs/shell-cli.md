---
permalink: shell-cli/
layout: default
title: The backstruct CLI
description: check, plan, trace, retire, page, drift, fixtures, release - what each verb reads, what it refuses, and what exit code means what.
nav_order: 2
---

Every verb takes `--root <dir>` (default `.`) and `--json`. Exit codes are part of the contract: **0 clean, 1 findings, 2 usage or environment**.

## The registry verbs

| verb | reads | does |
| --- | --- | --- |
| `check` | `back.json` + the tree | runs the gates and names `file:line` for every finding |
| `plan` | `back.json` + the version | lists what is retirable now and what blocks each entry |
| `trace <name>` | `back.json` | answers "what happened to this?" for a live entry or a tombstone |
| `retire <id>` | `back.json` + the proof | refuses while the proof still exists, then writes an append-only tombstone |
| `page` | `back.json` | writes `back/index.md` and, with `--html`, one self-contained page |
| `fixtures` | entry `fixtures` | materializes the old version itself and records its digest |

## The receipt verbs

These two do not need a registry at all - they judge a document against a tree.

| verb | reads | refuses |
| --- | --- | --- |
| `drift --state <doc>` | `commit:` and `version:` lines | a state doc that names no commit, is more than `--max-behind` commits behind, or disagrees with the packaged version |
| `release` | `CHANGELOG.md`, `package.json`, `docs/discussions/` | a top heading that names another version, entries left in `Unreleased`, or a version with no announcement |

## The gates

`back-dates` · `back-code` · `back-proof` · `back-target` · `back-silent-alias` · `back-order` · `back-tombstone` · `back-fixture` · `drift-*` · `release-*`.

Two of them are worth explaining, because they are the ones that fire on a project that thinks it is healthy:

- **`back-code`** runs in both directions. An entry with no annotation fails, *and* an annotation with no entry fails. A registry that drifts from the code in either direction is a registry that lies.
- **`back-tombstone`** refuses a retired thing with no `died` version or no `replace`. A tombstone that cannot say what took its place is not a tombstone, it is a hole with a label.

## Offline

`fixtures` writes a receipt with the artifact's digest, and `check` verifies that receipt without touching the network. An airgapped tree can prove what it carries; only materializing a new fixture needs a registry.
