---
permalink: registry/
layout: default
title: The registry file
description: The back.json grammar, the fields every record carries, and the seven kinds with the requirement each one adds.
nav_order: 3
---

# The registry file

`back.json` at the repo root is the only file backstruct reads for state. It is plain JSON, because a schema a machine cannot parse is a wish, and the file is meant to be read by a gate on every push.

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

| key | what it is |
| --- | --- |
| `spec` | the spec version the tree speaks; the loader refuses anything but `1` |
| `project` | the name the generated pages and the evidence bundle carry |
| `untilScheme` | `semver` or `date`, one per project and never mixed. Required: the loader refuses a registry that names none, because the two schemes read the same string differently and guessing one would date every record by a rule nobody chose |
| `scan` | the glob and comment-form pairs the annotation scan walks. Both are required: a glob nobody scans is invisible, and a rule that does not say where a claim lives cannot tell a comment from a string. The glob grammar is `*` within a segment and `**` as a segment of its own - nothing else. `?`, `[]`, `{}`, `!` and `..` are refused, because a rule that matches nothing is indistinguishable from a clean tree. A `**` at the end of a rule matches the files under it (`lib/**` reads every file under `lib`), and a glob with an empty segment - a leading, trailing or doubled slash - is refused, because it can never match a file |
| `entries` | what the project still carries, each with an `until` |
| `tombstones` | what the project has retired, each with a `died` version |

`scan` is declared in the file rather than inferred, so the scan is inspectable: a reader can see which files the tool reads before trusting its silence about the rest.

## The entry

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
  "code": ["bin/tool.mjs:612", "lib/presets.mjs:88"],
  "owner": "@dhaupin"
}
```

| field | required | meaning |
| --- | --- | --- |
| `id` | yes | unique across entries and tombstones; the annotation matches `^[a-z][a-z0-9-]{2,40}$` |
| `kind` | yes | one of the seven kinds below |
| `what` | yes | the old thing, as a reader would search for it |
| `replace` | yes | what new work uses, or `null` when nothing replaces it. `null` is a state a live entry can carry; it is not a retirement, because a tombstone has to answer "what do I use instead" - `retire` asks for one first (a doc link or the word for what a reader should do), and the `back-tombstone` gate refuses a tombstone without one |
| `since` | yes | the version the thing started being carried |
| `until` | yes | the version or date it dies; an entry without one fails the gate |
| `why` | yes | one sentence a newcomer can act on |
| `proof` | yes | a runnable check that still exercises the old shape, inside the tree |
| `code` | no, but a `shim` needs it | the locations carrying the annotation, or the shim's files, inside the tree. An entry that names none makes no claim on the tree, so the `back-code` gate has nothing to read for it - SPEC section 2 does not require it, and a `shim` is the kind that does |
| `owner` | yes | who answers for the entry |
| `decision` | when past `until` | the issue, ADR, or PR that justifies carrying it longer. `retire` copies it into the tombstone, so an early death that was already argued for does not need the argument twice |
| `fixtures` | when the proof needs an old artifact | a list of `{ registry, spec }` pairs to materialize; a spec is a package name with an optional version, or a `./` path to an artifact the tree carries |

A string of spaces is not a value: `"why": " "` satisfied "a record with no reason is a rule nobody can evaluate" while saying nothing, so a blank string field is refused the same way an empty flag value is - an unset variable is not a request. `null` is different, and stays the schema's way of saying "nothing here" (a key move's `replace`).

A field this table does not name is refused, with the field it probably meant: `unitl` is not a field, and an entry that spells it that way has no deadline - the same reason an unknown flag is a usage error rather than something to ignore. A field that belongs to the other record says so, because `died` on a live entry and `owner` on a tombstone are each the other record's business.

A `proof` may name a file or a file with an anchor (`tests/presets.test.cjs#the old flag still parses`). The gate checks that the file exists; the anchor is for the reader. It may not be the registry itself, by path or through a link: `back.json` exists for exactly as long as the entry does, so naming it proves nothing and every entry that did it was green. A `proof` or a `code` path that leaves the tree is refused when the registry loads: `existsSync` would pass any file on the machine for a proof, and the annotation scan would never see it, so neither is evidence the tree carries. A URL is refused for the same reason: `https://host/proof.json` resolves to the path `https:/host/proof.json`, which passes a containment test and matches nothing, so an entry could carry a link instead of a proof and the gate would have nothing to check.

`code` locations are `path` or `path:line`, and the same location twice is refused: one location is one claim, and a duplicate reads as a second file. A `path:line` claim is checked at that line: if the annotation sits elsewhere in the file, the finding names where it is, because a record that writes a line is claiming that line. A directory is a valid location: the entry then owns every file under it, which is how a shell script or a fixture tree carries an annotation without being matched by a `scan` glob.

## The seven kinds

| kind | `what` | `replace` | the requirement it adds |
| --- | --- | --- | --- |
| `alias` | the old name | the new name | `resolves` is a boolean; a renamed owned name must be `false`, and a value-shaped name that may resolve (a preset, a config value) says so with `userFacing: true` |
| `rename` | the old path | the new path | both are tree-relative paths, and the old path is still served: a stub, a redirect, or a moved-link rewrite |
| `key` | the old config path | the new config path, or `null` | `migration` names the code that reads the old shape |
| `surface` | the verb, flag, or export | its replacement, or `null` | `deprecatedIn` names the version the warning started |
| `shim` | the translation it performs | `null` | `code` lists exactly the shim's files, and the proof exercises both sides |
| `data` | the schema version | the migration id | `from` and `to` versions; the migration is idempotent or refuses |
| `artifact` | the frozen artifact, named so a reader knows which one | `null` | the proof is the run that uses it, and the fixture is committed or reproducible |

The two alias-shaped kinds behave differently on purpose. A user-facing flag that resolves, warns, and dies on schedule is an `alias`. A renamed owned name that resolves silently is a bug, because it becomes a permanent second name, so a `rename` of an owned name fails and names the replacement instead.

The gate enforces what it can read from the tree: the code claim, the proof, the alias rule, the kind's own field, and a fixture's digest. The rest is review matter, which the spec names so a reviewer knows what to look for.

Before any gate runs, the loader checks the grammar this page describes and refuses a registry that breaks it (exit 2, with the record named). A key that appears twice in one object is refused rather than resolved: JSON keeps the last one, so the file a reviewer approved would not be the registry that runs. `project` is one line, because the generated page renders it into frontmatter. A fixture `spec` is a package (`name`, `name@version`, `@scope/name@version`, `name==1.0`) or a `./`-relative artifact this tree carries - `npm pack` and `pip download` both read a URL or any path on the machine, so anything else is refused before it reaches them. The rest: `spec` must be `1`, `project` must name something, `entries` and `tombstones` must be arrays, `scan` must be an array of rules with readable globs, `untilScheme` is present and is `semver` or `date` (an omitted `entries` or `tombstones` reads as an empty list, and one that is present and not a list is refused; an omitted scheme is refused), an `id` matches `^[a-z][a-z0-9-]{2,40}$` and is unique within its list, `kind` is one of the seven, every entry names its `what` and its `owner`, and an entry's `fixtures` is an array of `{ registry, spec }` when present (on the entry - a registry-level `fixtures` is a key the loader refuses, because the record that declares a fixture is the entry the proof belongs to). An id outside that shape is the one worth refusing loudly: no annotation could ever match it, so the entry would sit in the registry looking healthy and enforcing nothing. `scan` is refused when it is missing for the same reason - without rules the tool is blind, and a blind run reports a clean tree - and an empty list is refused the same way, because `"scan": []` is that blind run written out. A registry that needs no rule because every entry names a directory is still asked to name one: a scan that reads nothing cannot report an annotation nobody declared.

Dates are checked against the project's own scheme, not just parsed: `since`, `until`, `deprecatedIn`, a `data` move's `from`/`to`, and a tombstone's `died` all have to be versions (or calendar dates) the scheme can read, `since` has to come before `until`, `deprecatedIn` cannot be later than `until` or earlier than `since` (born deprecated is legal, so the two may be the same), and a tombstone's `died` cannot precede its entry's `since`. A date the scheme cannot read is a finding, because a comparison that cannot be made is not a comparison that says "equal".

## The annotation

The code-side half of a record is a comment on one line, in a file matched by `scan`:

```js
// BACKSTRUCT: profile-flag - reads --profile as --preset until 2.0.0
```

The comment form is the scan rule's business, not the tool's: `//` for JavaScript, `#` for shell and Python, `<!--` for markdown. In a markdown file a fenced block and an inline code span are examples of the form, not claims in the tree - the page that teaches the annotation has to be able to show one - so a real claim on a page sits outside both, as an HTML comment. The rule enforces it: the marker has to be the last thing on the line before the token (a comment form's own decoration, such as the `*` of a `/**` block, may sit between them), so a name that appears in a string with no comment around it is text, not a claim - and neither is one with a `//` somewhere to its left, which is what a URL in a string looks like. A line scanner cannot see further than that: a line whose comment form directly precedes the token reads as a comment, and no rule will save you from quoting the annotation. A line scanner cannot see where a block of code ends, so the only location an annotation satisfies is the line it sits on: `code` names the lines that carry an annotation, not the extent of the code it describes. Two rules may match the same file - a broad `lib/**` beside a narrow `lib/*.mjs` - and one annotation is still one claim, so a finding is reported once. A file the scan matches and cannot read is a finding naming the file; so is a **directory** it cannot enter, because `readdir` failing on a subtree used to read as an empty subtree and the run came back clean with an annotation behind it - the same lie a rule that matches no file tells. The scan reads real files and does not follow symlinks, and it does not enter `node_modules`, `.git` or `.backstruct` (a glob that names one of them is refused, because it can never match) - the last is the tool's own cache, and a materialized fixture is a frozen copy of old code, so an annotation inside one is history rather than a claim in this tree; a `code` location that is a symlink is reported as one, and so is one inside those three directories, because the annotation behind either is invisible to a scan that will not follow it or enter them.

The rule runs in both directions:

1. An annotation whose id has no entry fails as undeclared.
2. An entry whose `code` locations no longer exist, or no longer carry the annotation, fails as stale.
3. The two forms are not interchangeable. `BACKSTRUCT:` on an id that is only a tombstone fails, because a shim that outlives its entry is exactly the permanent second name the registry exists to prevent. `BACKSTRUCT-TOMBSTONE:` on an id the registry still carries fails too, because the code would be burying something the registry says is alive. A tombstone annotation never satisfies an entry's `code` claim.

That is what makes the file honest. A registry that only a human reads drifts; a registry the code has to agree with cannot drift quietly.

## The tombstone

A retired entry moves to `tombstones`, with the version it died in and the thing that replaced it:

```json
{
  "id": "profile-flag",
  "kind": "surface",
  "what": "--profile <name>",
  "replace": "--preset <name>",
  "since": "1.10.0",
  "until": "2.0.0",
  "died": "2.0.0",
  "decision": "your-org/your-repo#412",
  "retiredBy": "@dhaupin",
  "approver": "@reviewer",
  "proof": "runs/receipts/2026-12-19T22-10-profile-flag.json",
  "why": "one minor of warning was enough; no tree in the matrix used it"
}
```

A tombstone is append-only, and `plan` never lists it. It keeps the `since`/`until` the entry claimed when it died, so `back-order` can judge an early death; those are a record, not a deadline. `retire` is the only writer. [Evidence and tombstones](/backstruct/evidence/) covers the three forms a tombstone takes and the rules that keep it trustworthy.

## A real registry

[`examples/coreforge.back.json`](https://github.com/dhaupin/backstruct/blob/main/examples/coreforge.back.json) is the eight-entry registry that started the tool: a flag alias, two renames, two config keys, a data migration, an alias, and the upgrade matrix that proves them. It is the best answer to "what does a filled-in registry look like", because it came from a real audit rather than a demo. Copy the shape, not the paths: the proofs in it point at the tree it was audited in.
