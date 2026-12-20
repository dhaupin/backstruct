---
permalink: discussions/announcing-v0.2.6/
layout: default
title: "v0.2.6: three surfaces that claimed more than they did"
description: the eight gate ids become seven, /back shows why and decision, and --json stops dropping what the human output renders.
version: 0.2.6
---

# v0.2.6: three surfaces that claimed more than they did

One theme this time, in three places: a surface promised something the code did not do.

## The eighth gate

`check` could emit eight gate ids. Seven were in the table on [The gates](/backstruct/gates/); `back-fixture` was mentioned in a paragraph below it, while the README, the SPEC's one-line scope and the landing page all said **seven gates**. A `--json` consumer matching on `gate` would have found an id the documentation did not list.

The fix is not to write "eight" everywhere. `docs/gates.md` already states the principle that settles it:

> Each kind also carries one field of its own, and the gate that owns the subject enforces it rather than a gate of its own.

A `key` needs `migration` and `back-proof` enforces it; a `shim` needs `code` and `back-code` does. A fixture receipt is the same kind of fact - it is the evidence that a compatibility claim was tested, which is what `back-proof` is for. So the fixture checks (no receipt, a materialized artifact gone missing, bytes that no longer match the digest) report under `back-proof`, and the seven gates are the seven again.

If you match on `gate` in `--json`, that is one id instead of two. The messages are unchanged: `no receipt for npm:./oldpkg` still reads exactly the same.

## The page that hid the human field

`/back` is the generated page, and its own description calls it the human face of the registry. It listed the id, the kind, what the thing is, what replaces it, and the date it dies. It did not list `why` - the one field in the registry written for a person to read - and it did not list a tombstone's `decision`, which is the answer to "who decided this, and on what grounds".

A newcomer could see that something was still carried and when it would go, but not whether it should be. Both tables carry the sentence now, on the markdown and the HTML surface: `why` on carried entries, `decision` on tombstones.

## `--json` printed less than the terminal did

The SPEC says `--json` is the same data the human output renders. It was not, in three ways:

- `plan` and `trace` printed a bare array while every other verb printed an object with `ok`, so a consumer had to branch on the shape before it could branch on the result. They print `{ ok, entries }` and `{ ok, matches }` now.
- `fixtures` printed one line per materialized artifact and then dropped them from the JSON. A CI job could see that the verb succeeded but not what it fetched, or the digest of what it fetched. `materialized` carries `{ id, registry, spec, file, sha256 }`.
- `check --evidence` wrote a bundle and told the terminal where it went, while the JSON said nothing about it. The report carries `evidence` now.

Every verb prints one object with `ok` on it. `ok` means "clean" for the verbs that report (`check`, `fixtures`, `drift`, `release`) and "the verb ran" for the verbs that act or answer (`plan`, `trace`, `retire`, `page`). The whole table is on [The CLI](/backstruct/cli/), because a machine-readable contract that is only in the source is a rumour.

## The tests that keep the promises

Three, one per section: the gate ids the code can emit must equal the seven the docs table lists, in both directions; the page's markdown and HTML must carry the `why` and `decision` columns; and every verb's `--json` must be one object with `ok`, with `fixtures` carrying what it materialized and `check --evidence` naming its bundle.

## Also in this release

The site's own registry gained its first tombstone. `cli-page-rename` was retired at 0.2.5 when the shell took `/shell-cli/` back for its own CLI reference, and the reason is recorded in the tombstone rather than in a post. It is on [/back](/backstruct/back/), where the new `decision` column earns its keep.
