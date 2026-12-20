---
permalink: discussions/announcing-v0.2.4/
layout: default
title: "v0.2.4: every date, not just the deadline"
description: since was never parsed, an unreadable date compared as 0.0.0, a glob could match nothing and look clean, and a quoted YAML version broke the release gate.
version: 0.2.4
---

# v0.2.4: every date, not just the deadline

The third pass asked a narrower question than the first two: where does the tool *look* like it is checking something and is not? The answers clustered around dates, and around silence.

## A date the tool cannot read is not a date that says "long ago"

`until` was parsed and validated. `since` was neither. Neither were `deprecatedIn`, a `data` move's `from`/`to`, or a tombstone's `died`. So this passed a clean run:

```json
{ "since": "soon", "until": "2.0.0", "deprecatedIn": "1.0.0" }
```

Worse than the missing check was what sat under it. The version parser returned `[0, 0, 0]` for anything it did not understand, so an unreadable `until` compared as a deadline long past, and an unreadable `since` compared as one that had not started - silently, in both directions, whichever way made the record look fine. The parser returns `null` now, and every comparison says so instead of answering a question nobody asked.

## An entry that dies in the version it was born is not a deprecation

With the dates read, the order of a record became checkable, and two records that used to pass do not: `since` at or after `until`, and `deprecatedIn` after `until`. The first is a thing that was deprecated the moment it arrived. The second is a warning that starts after the thing is gone.

The calendar matters too. `2026-02-30` is not a date, and it was accepted because the check was four digits, a dash, two digits, a dash, two digits. `2024-02-29` is a date, and still is.

## A rule that matches nothing looks exactly like a clean tree

The scan engine reads `*` within a segment and `**` as a segment of its own. Everything else is taken literally - so `lib/*.{mjs,js}` was a rule that scanned no files, found no annotations, and reported a clean run. `!lib/a.mjs`, `lib/?.mjs`, and `../outside/*.mjs` did the same.

The loader refuses them now, in the same voice it uses for a record it cannot check: the engine reads two characters, and a rule using a third would be a rule that lies about what it sees.

## Silence in the loader

Three more fields were checked by nobody: `project` (the page printed `undefined`), `scan` (missing rules meant the tool was blind and reported a clean tree), and `fixtures` (a wrong type reached an iteration and came out as `internal error: object is not iterable` - caught, but not the truth). And a tombstone could die at `"soon"` and name nothing.

## The release gate broke on quoted YAML

`version: "0.2.4"` - which is what a formatter writes - was read as a post that names no version, so a correctly announced release failed. Quoting and a trailing comment are read now.

## PASS, then an error, is not a run you can trust

`check --evidence notadir` printed `PASS` and then `internal error: EEXIST ... this is a bug in backstruct`. Pointing the bundle at a file is a usage error, and it is named before any verdict. The bundle is also written before the verdict now, so a PASS always has its evidence beside it rather than after it.

## And one of mine

The 0.2.3 `trace` matched every annotated entry against any needle, because the annotation location was added without testing it against the query. `trace zzz-nothing` returned a hit. Fixed, and tested.

## How to check it

```bash
npm test                     # 103 tests
node bin/backstruct.mjs --version
node bin/backstruct.mjs check --root examples/demo
npm publish --dry-run        # the battery rides the publish
```
