---
permalink: discussions/announcing-v0.2.2/
layout: default
title: "v0.2.2: the edges"
description: The loader refuses what it cannot check, a typo'd flag is usage, refusals are JSON, and each kind has to carry its own field.
version: 0.2.2
---

# v0.2.2: the edges

This release is a pass over the places where the tool was polite when it should have been blunt. None of it changes what backstruct is for; all of it changes whether a green run means anything.

## The loader refuses what it cannot check

SPEC 1 section 2 always said an `id` must match `^[a-z][a-z0-9-]{2,40}$` and be unique, and that `kind` is one of seven. Nothing enforced it. The quiet failure was the id: an entry called `tree-1.5` could never be matched by the annotation form, so it sat in the registry looking healthy while its annotation claim enforced nothing at all.

The loader now refuses the registry before any gate runs - exit 2, naming the record:

```text
backstruct: back.json: entries[0] (tree-1.5): id "tree-1.5" must match [a-z][a-z0-9-]{2,40} - no annotation can match it
```

Same for a duplicate id, an unknown `kind`, a `scan` rule with no `glob`, an `untilScheme` that is neither `semver` nor `date`, and an entry with no `what` or `owner`. Exit 2 rather than 1 is deliberate: the gates report on a tree, and a registry the loader cannot trust has no tree to report on.

This is also how the reference registry in `examples/coreforge.back.json` turned out to be non-conformant with its own spec - one id with dots, two `key` entries with no `migration`. Both fixed. A shipped example that fails the tool's own rules is an advertisement for the failure.

## A typo is not a clean run

`backstruct check --evidance out` used to run `check`, ignore the unknown flag, and print PASS. Nothing was written, nothing failed, and the evidence bundle somebody expected was not there.

Unknown flags are usage errors now, with the flag named. `--flag=value` works, a flag with no value says so instead of throwing, and the verb may sit anywhere among the flags - `--root . check` used to make `.` the verb.

## Refusals are data

With `--json`, a refusal is on stdout and nothing is on stderr:

```json
{ "ok": false, "error": { "message": "proof lib/a.mjs still exists - the old path is still exercised; delete the proof first, or --force", "code": 1 } }
```

`code` is the exit code the same refusal produces. A CI job can branch on the number and still show the sentence, which is what the exit-code contract was for.

## Each kind carries its own field

The kinds table in SPEC 1 section 3 lists one extra requirement per kind, and the gates ignored them. They are findings now, under the gate that owns the subject: `deprecatedIn` on a `surface` and `from`/`to` on a `data` move (`back-dates`), `migration` on a `key` (`back-proof`), `code` on a `shim` (`back-code`), `replace` on a `rename` (`back-target`), `resolves` on an `alias` (`back-silent-alias`).

The alias rule needed one more idea. It used to guess "user-facing" from `what` starting with `-`, which meant a preset name that resolves correctly was reported as a silent alias. A value-shaped name now says so with `userFacing: true`: a claim in the record instead of a guess in the tool.

## An early death leaves the date it skipped

`retire` wrote a tombstone with the version it died at and dropped `until` - which is exactly the field `back-order` reads to decide whether the death was early. So the gate could only fire on tombstones written by hand, and never on the ones the tool wrote.

Tombstones carry `since` and `until` now, and `retire` refuses an early death without `--decision`. Dying early is allowed; dying early by accident is the thing the gate exists to catch.

## Smaller edges

A registry saved with a byte-order mark was refused as invalid JSON, which is an editor's signature rather than a defect. `--today` validation crashed on its own ordering bug. `drift` threw a stack trace when the state document was missing. The annotation walk read symlinked directories as files. `release` matched a post for `v0.2.10` as an announcement for `v0.2.1`. `page --md` wrote into the caller's directory instead of the tree. `check --evidence` would write into a directory full of somebody else's files. All fixed, each with a test in `tests/edges.test.cjs`.

## How to check it

```bash
npm test                                        # 75 tests, the edge file included
node bin/backstruct.mjs check                   # still one line
node bin/backstruct.mjs check --root examples/demo
node bin/backstruct.mjs check --bogus            # exit 2, flag named
node bin/backstruct.mjs check --json --bogus     # exit 2, JSON on stdout
```
