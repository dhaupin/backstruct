---
title: What backstruct is
description: One registry, one annotation form, seven gates, nine verbs, and a tombstone at every removal site.
nav_order: 5
---

backstruct is four things that agree with each other: a registry file, an annotation form, a gate set, and a verb set. Each one exists to keep the other three honest.

## The registry

`back.json` at the repo root is the only file the tool reads for state. It is plain JSON, because a comment is not a schema and a schema that a machine cannot parse is a wish.

```jsonc
{
  "spec": 1,
  "project": "backstruct",
  "untilScheme": "semver",
  "scan": [
    { "glob": "bin/**/*.mjs", "comment": "//" },
    { "glob": "docs/**/*.md", "comment": "<!--" }
  ],
  "entries": [],
  "tombstones": []
}
```

`untilScheme` is `semver` or `date`, one per project and never mixed, and required - the loader will not guess which one a registry means. `scan` is a list of glob and comment-form pairs, declared in the file so the scan is inspectable instead of magic. `entries` is what the project still carries; `tombstones` is what it has retired.

An entry is a record, and every field in it is load-bearing:

| field | meaning |
| --- | --- |
| `id` | matches `^[a-z][a-z0-9-]{2,40}$`, unique across entries and tombstones |
| `kind` | one of the seven below, a closed set |
| `what` | the old thing, as a reader would search for it |
| `replace` | what new work uses; `null` means nothing replaces it, it goes |
| `since` | the version the thing started being carried |
| `until` | the version or date it dies; required, always |
| `why` | one sentence a newcomer can act on |
| `proof` | a runnable check that still exercises the old shape |
| `code` | the locations that carry the annotation, or the shim's files |
| `owner` | who answers for it |
| `decision` | the issue, ADR, or PR that justifies carrying it past its date |
| `fixtures` | the old artifacts to materialize, each with a registry and a spec |

`until` is the field that makes the rest a registry instead of an archive. An entry without a death date is not legacy, it is the product, and the gate refuses it.

## The seven kinds

| kind | `what` | `replace` | extra requirement |
| --- | --- | --- | --- |
| `alias` | the old name | the new name | `resolves` is a boolean; a renamed owned name must not resolve, and a value-shaped name that may resolve says `userFacing: true` |
| `rename` | the old path | the new path | the old path is still served by a stub, a redirect, or a moved-link rewrite |
| `key` | the old config path | the new config path, or `null` | `migration` names the code that reads the old shape |
| `surface` | the verb, flag, or export | its replacement, or `null` | `deprecatedIn` names the version the warning started |
| `shim` | the translation it performs | `null` | `code` lists exactly the shim's files, and the proof exercises both sides |
| `data` | the schema version | the migration id | `from` and `to` versions; the migration is idempotent or refuses |
| `artifact` | the frozen fixture path | `null` | the proof is the run that uses it, and the fixture is committed or reproducible |

The two alias-shaped kinds exist because they behave differently on purpose. A user-facing flag that resolves, warns, and dies on schedule is an `alias`. A renamed owned name that resolves silently is a bug, because it becomes a permanent second name, so a `rename` of an owned name fails and names the replacement instead.

The gate enforces what it can read from the tree: the code claim, the proof, the alias rule, and a fixture's digest. The rest is review matter, which the spec names so a reviewer knows what to look for.

## The annotation

The code-side half is a comment, on one line, anywhere in a file matched by `scan`:

```js
// BACKSTRUCT: profile-flag - reads --profile as --preset until 2.0.0
```

A line scanner cannot see where a block of code ends, so the only location an annotation satisfies is the line it sits on: `code` names the lines that carry an annotation, not the extent of the code it describes. Listing the last line of a block is a finding, because there is no annotation there. The scan reads real files and does not follow symlinks, and it does not enter `node_modules`, `.git` or `.backstruct` (a glob that names one of them is refused, because it can never match); a `code` location that is a symlink, or that sits inside one of those three directories, says so instead of claiming the annotation is missing.

The rule runs in both directions, and both halves are enforced:

1. An annotation whose `id` has no entry fails as undeclared.
2. An entry whose `code` locations no longer exist, or no longer carry the annotation, fails as stale.

That is the property that separates a registry from a list. The registry is not something a person maintains; it is a claim the code has to keep making.

## The gates

| gate | refuses |
| --- | --- |
| `back-dates` | a missing or unparseable `until`, or a passed date with no `decision` |
| `back-code` | a stale entry, or an annotation with no entry |
| `back-proof` | no proof, or a proof file that no longer exists |
| `back-target` | a `replace` that points at something itself retired, or a `rename` naming something that is not a path in the tree |
| `back-silent-alias` | an `alias` of an owned name that still resolves (a flag may resolve and warn) |
| `back-order` | a removal dated before its `until`, with no `decision` recorded |
| `back-tombstone` | a retired thing with no `died` version, no `replace`, or no tombstone |

`check` runs them and names `file:line` for every finding.

### The other seventeen gates

`check` is the registry's battery, not the whole tool's. Three verbs judge things that exist only after another run:

| verb | gates | what they judge |
| --- | --- | --- |
| `verify <bundle>` | ten `bundle-*` | the bundle's shape and arithmetic (`bundle-json`, `bundle-manifest`, `bundle-sums`, `bundle-digest`), its file set (`bundle-missing`, `bundle-stray`), whether `report.json` is self-consistent (`bundle-report`) and agrees with the manifest (`bundle-agree`), whether its subject is still this tree's (`bundle-drift`: the registry, the receipt, and the version every date is read against), and whether a fresh run dated to the bundle's own day finds the same things (`bundle-rerun`) |
| `release` | four `release-*` | the version against the manifest (`release-pkg`), a dated heading that carries entries (`release-changelog`), an `[Unreleased]` that carries entries under a dated heading, where the extractor would ship them as that release's (`release-unreleased`), and an announcement that names the version and says something (`release-post`) |
| `drift --state` | three `drift-*` | that the state document names a commit in this line of history and not too far behind it (`drift-commit`), that its version is the tree's (`drift-version`), and that the commit and version it claims are readable (`drift-provenance`) |

[The gates](https://docs.creadev.org/backstruct/gates/) is the full twenty-four with the message each one prints.

## The verbs

| verb | does |
| --- | --- |
| `check` | runs the seven gates and writes nothing |
| `plan` | lists what is retirable now, and the proof that blocks each item |
| `trace <thing>` | who still touches this: entries, tombstones, proofs, fixtures, and the person who owns it |
| `fixtures` | materializes the old shapes and writes a receipt per artifact |
| `retire <id>` | removes the entry and its shim, refusing while the proof exists, and writes the tombstone |

Four more verbs ride along: `page` renders the registry as a human page, `drift` compares a state document with the tree it describes, `release` refuses a version with no dated notes or no announcement, and `verify` re-judges an evidence bundle with a second run. Every verb takes `--root <dir>` and `--json`.

## The tombstone

A retirement is the moment the record matters most, so it leaves three marks:

1. A registry tombstone with the id, the kind, the `what`, the `replace`, the `died` version, the `decision`, and the proof that justified the removal.
2. A one-line comment where the code was: `BACKSTRUCT-TOMBSTONE: profile-flag -> --preset, died 2.0.0`.
3. A stub at the old URL when the retired thing was a surface: the old permalink, one sentence, and a link to the replacement.

A tombstone is append-only, and `plan` never lists it. It keeps the `since`/`until` the entry claimed when it died, so `back-order` can judge an early death; those are a record, not a deadline. [Evidence and tombstones](https://docs.creadev.org/backstruct/evidence/) is the long form.

## What it needs from you

An owner, a reason, a proof, and a date. A repository with none of the four is not ready for the registry, and that is fine: an empty registry passes, because the format asks only for what a project can honestly say on day one. [How to adopt it](/how/) is the path from there.
