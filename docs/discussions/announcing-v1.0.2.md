---
permalink: discussions/announcing-v1.0.2/
layout: default
title: "v1.0.2: the verbs get walked by CI"
description: eight verbs had only ever been exercised by hand - a refusal that stops refusing still exits 0, so the walk is a test now.
version: 1.0.2
---

# v1.0.2: the verbs get walked by CI

Every release so far came from walking the tool by hand. This one fixes the reason that had to keep happening: nothing in the repo walked the verbs.

The content tests judge the docs. The gates judge this repo's own registry. Between them, `check`, `plan`, `trace`, `fixtures`, `retire`, `page`, `drift` and `release` were exercised only when a human sat down to try them - and a refusal that quietly stops refusing still exits 0, so the next regression would have been invisible.

`tests/tool.test.cjs` builds a tree for each verb and asserts the exit code *and* the message:

- an unknown flag is a usage error, not a quiet `check`; `--root ""` is refused instead of judging the working directory
- `check` passes a clean tree with `--json` `ok`, and reports a missing `since` and a proof that does not exist
- `retire` refuses in order: no `--version` (exit 2), an approver who is the owner (exit 1), a proof that still runs (exit 1) - then writes the tombstone, and `trace` reads it back as retired
- a fixture is materialized, tampered with, and deleted: the digest mismatch and the missing file are both findings
- `page --md back.json` is refused and the ledger is byte-identical afterwards
- `drift` refuses a missing stone, a stone with no commit, and an unknown revision, and accepts a stone that names HEAD
- `release` refuses unreleased entries, a missing post, and a `--version` that disagrees with the manifest

The assertions name the message where the exit code is not enough. The first draft of the `retire` case checked only `exit 2`, and disabling the `--version` guard still exited 2 through a later branch - a green check that judged nothing, in the test written to catch exactly that. It matches `/needs --version/` now, and the mutation fails.
