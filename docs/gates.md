---
permalink: gates/
layout: default
title: The gates
description: Seven registry gates and four receipt gates, each with what it refuses, the message it prints, and the exit code it ends in.
nav_order: 7
---

# The gates

`backstruct check` runs seven gates over the registry and the tree. Each finding names a place and a cause, and the report is ordered by place - file, then line number, then gate - so two runs over the same tree print the same bytes, and findings in one file come out in the order a reader scrolls past them (`docs/a.md:9` before `docs/a.md:10`, which a whole-string compare got wrong).

A registry finding names the entry id rather than a line number (`back.json:profile-flag`), because a JSON line moves whenever an entry above it changes and the id does not. A tree finding names `file:line`, because that is where a reader has to look.

## The seven registry gates

| gate | refuses | example message |
| --- | --- | --- |
| `back-dates` | a missing or unparseable `since`/`until`/`deprecatedIn`/`from`/`to`, a record out of order, a passed date with no `decision`, or a kind's own date field missing (`deprecatedIn` on a `surface`, `from`/`to` on a `data` move) | `back-dates: back.json:profile-flag: until 1.9.0 passed (at 2.0.0) with no decision` |
| `back-code` | a stale entry, an annotation with no entry, an annotation in the wrong form (a live `BACKSTRUCT:` on a retired id, or a tombstone on a live one), a `scan` rule that matches no file in the tree, or a `shim` with no `code` | `back-code: bin/tool.mjs:88: BACKSTRUCT: profile-flag has no entry` |
| `back-proof` | no proof, a proof file that does not exist, a `key` move with no `migration`, a declared fixture with no receipt, a fixture that has gone missing, or one whose bytes no longer match its digest | `back-proof: back.json:ledger-rename: proof tests/ledger.test.cjs not found` |
| `back-target` | a `replace` that points at something itself retired, a `replace` that names the entry itself, a `rename` with no `replace`, a `rename` whose `what` or `replace` is not a tree-relative path, or a `shim`/`artifact` that carries a `replace` at all | `back-target: back.json:cli-page-move: replace "docs/cli.md" is itself retired` |
| `back-silent-alias` | an `alias` that does not declare `resolves`, or one of an owned name that still resolves (a flag, or a name the entry marks `userFacing`, is exempt) | `back-silent-alias: back.json:content-alias: alias of an owned name must not resolve - it must fail and name content` |
| `back-order` | a tombstone that died before its `until` with no `decision` | `back-order: back.json:profile-flag (tombstone): retired at 1.9.0 before its until 2.0.0, with no decision` |
| `back-tombstone` | a retired thing with no `what`, no readable `died`, no `replace`, a `died` before its `since`, or an id that is both live and dead | `back-tombstone: back.json:profile-flag (tombstone): no died version` |

`back-dates` compares `until` with the packaged version (or `--version`), and with `--today` when the scheme is `date`. A tree that names no version, or names one the scheme cannot read, cannot have a deadline judged against it: that is a finding at `package.json`, not a quiet `0.0.0`, and the bundle it writes records `null` rather than a version it does not have. A passed date is not a warning: it is the anti-graveyard rule, and the fix is either to retire the entry or to record a `decision` and keep it deliberately.

Every date-shaped field is read, not just `until`. `since`, `deprecatedIn`, a `data` move's `from`/`to`, and a tombstone's `died` must parse in the project's scheme, or the gate says so - an unreadable date used to compare as `0.0.0`, which meant "long ago" for a deadline and "not yet" for a `since`, silently, in both directions. The order is checked as well: `since` must be before `until`, and `deprecatedIn` no later than it. An entry that dies in the version it was born is not a deprecation, and a warning that starts after the thing is gone is not a warning. Under `date`, a date has to exist on the calendar: `2026-02-30` is refused, `2024-02-29` is not.

Prereleases sort below their release, so `1.0.0-rc.1` has not reached a `until: 1.0.0` deadline; build metadata (`1.0.0+build.5`) is read and ignored, as semver says it should be.

Each kind also carries one field of its own, and the gate that owns the subject enforces it rather than a gate of its own: a `surface` needs `deprecatedIn` and a `data` move needs `from`/`to` (`back-dates`); a `key` needs `migration` (`back-proof`); a `shim` needs `code` (`back-code`); a `rename` needs `replace` (`back-target`); an `alias` needs `resolves` (`back-silent-alias`). A record missing its kind's field cannot be checked, so it is a finding, not a warning.

A `code` location that is a symlink is its own finding: the scan reads real files and does not follow links, so the annotation behind one is invisible, and saying "no annotation" would send you looking for something that is there.

`back-code` runs in both directions, which is the property that makes the registry a claim instead of a list. It also accepts a directory in `code`: the entry then owns every file under it, and one annotation anywhere beneath is enough. That is how a fixture tree or a shell script carries a claim without a `scan` glob that reaches it. A file the scan matches but cannot read is a finding too: a skipped file is an annotation nobody checked. So is a rule that matches no file at all: the loader checks the glob's shape, but only the tree can say whether there is anything under it, and a rule that reaches nothing is a scan that never happens - `src/**` after a move to `lib/` judged no annotation and reported a clean tree. A rule is matched segment by segment with a memo, so a chain of `**` cannot make the scan exponential: forty of them over a deep path used to run forever.

`back-proof` checks that the proof file exists, and that a declared fixture still matches the receipt of the run that materialized it. It cannot know whether the proof still tests the old shape, so a proof that exists but asserts nothing is a review matter. The gate refuses the easy lie, not every lie.

A path inside the tree means the file, not the string. A proof, a `code` path, a `--md` or `--html` page, an `--evidence` directory and a `--dir` fixture target are all checked against the tree the files actually land in, so a symlink cannot carry one of them somewhere else: `evidence/x.json -> ~/.ssh/id_rsa` is refused as a link out of the tree, a dangling link is refused before it creates its target, and a link that stays inside the tree is still a proof. The lexical test alone passed every one of those. The same rule covers what the tool reads: a FIFO, socket or device where the registry, a receipt or a state doc belongs is refused by name (`back.json is not a regular file - the registry is the ledger this tool reads`) instead of blocking the run forever, and a pipe under a scan glob is a finding, not a hang.

`back-target` catches the chain: a replacement that is itself retired is how an alias ends up pointing at another alias, which points at a name nobody serves any more. It reads a `rename`'s two values as the paths SPEC section 3 says they are: a URL, an absolute path or a `..` in either one is a finding, because those are the values the kind table gives to an `alias`, and a rename that carried one named no place in this tree. It also refuses a `replace` that names the entry's own id, because a replacement new work can use instead is by definition something else. And it refuses a `replace` on a `shim` or an `artifact`: the kind table says both carry `null`, because a shim is the translation and an artifact is the frozen thing - neither is a pointer at a successor, and a registry that gave one a `replace` passed a check that promised to read the kind table.

`back-silent-alias` is the family rule as a gate. A user-facing flag may resolve and warn, and so may a value-shaped name (a preset, a config value) that the entry marks `userFacing: true` - the marker is what turns a guess about the name's shape into a claim the record makes. A renamed owned name may not resolve silently, because a silent alias is a permanent second name, and the whole point is that the old name fails and names the new one.

`back-order` fires when a tombstone died before its entry's `until` and no decision records why the date moved in. Retiring early is allowed; retiring early by accident is not. `retire` writes `until` into the tombstone it leaves, so the gate judges what the entry said at the moment it died instead of a field that has since vanished.

`back-tombstone` refuses a tombstone that cannot say what died, when, or what replaced it, and an id that is both a live entry and a tombstone. A tombstone is a record, and a record with no date is a hole with a label - so `died` is read in the project's scheme, and `what` has to name the thing. The `since` and `until` `retire` copies in are read in that scheme too: a date the scheme cannot parse is a finding rather than an order check that quietly does not happen, which is how a tombstone with a broken date would look dated and judge nothing.

## The fixture checks

The fixture checks are part of `back-proof`, and they are what make a compatibility claim testable offline. An entry with `fixtures` declares an old artifact to materialize:

```json
"fixtures": [{ "registry": "npm", "spec": "left-pad@1.3.0" }]
```

`backstruct fixtures` downloads the artifact with `npm pack` or `pip download`, writes it under `.backstruct/fixtures/<id>--<registry>--<spec>/`, and records its sha256 in a receipt. One directory per fixture, so two versions of one package do not share a tarball; the download lands in a staging directory and moves into place only when it worked, so a failed re-run leaves the artifact and the receipt it already had. A receipt for a fixture nobody declares any more is dropped with its directory: the cache is exactly the receipt. A registry it does not know is a finding, not a skip, and so is a `spec` shaped like a flag: a spec is a package name, never an argument, and the tool passes it after `--` so it cannot become one. `check` then refuses an entry with no receipt, a fixture that has gone missing, or a fixture whose bytes no longer match the digest. The cache is pruned, and a prune is a delete: it only removes what `fixtures` writes - the receipt and one directory per fixture - so a `--dir` pointing at a directory holding anything else is refused instead of emptied. Materializing needs a registry; verifying does not, which is what lets an airgapped tree prove what it carries.

## The receipt gates

`drift` and `release` are not registry verbs, and their gates are named for what they compare.

| gate | refuses |
| --- | --- |
| `drift-provenance` | a state document with no `commit:` line or no `version:` line |
| `drift-commit` | a revision that is not in the tree's history, or a document more than `--max-behind` commits behind HEAD |
| `drift-version` | a document whose version disagrees with the packaged version |
| `release-pkg` | no `package.json` version to check against, or a `--version` that disagrees with the manifest |
| `release-changelog` | no changelog, no dated version heading, a top heading that names another version, or a dated heading with no entries under it |
| `release-unreleased` | an `[Unreleased]` that carries entries but sits under a dated heading, where the notes extractor would ship them as that release's |
| `release-post` | a version with no announcement post in `docs/discussions/`, or a directory standing where the post belongs |

`verify` judges a bundle rather than a tree, and its codes are named for the part of the bundle that did not hold.

| gate | refuses |
| --- | --- |
| `bundle-missing` | a file the bundle must carry (`back.json`, `report.json`, `manifest.json`, `SHA256SUMS`) or one `SHA256SUMS` lists but the directory does not hold |
| `bundle-digest` | bytes that do not hash to the digest `SHA256SUMS` records |
| `bundle-stray` | a file in the bundle that `SHA256SUMS` does not list - the bundle owns exactly its own names |
| `bundle-sums` | a `SHA256SUMS` line that is not `<sha256>  <file>`, or a file listed twice |
| `bundle-json` | a `report.json` or `manifest.json` that does not parse - the report is the verdict and it must be readable |
| `bundle-manifest` | a `files[]` row naming a file outside `SHA256SUMS`, a digest that disagrees with the bytes, or a manifest `SHA256SUMS` does not carry |
| `bundle-report` | `ok` that disagrees with `findings[]`, a report with no list, or a finding that is not `{gate, where, msg}` |
| `bundle-agree` | a manifest and report that disagree on project, spec, version, or date |
| `bundle-drift` | a registry, receipt or version that is no longer the tree's - the report is about a tree that moved |
| `bundle-rerun` | a second `check`, dated to the bundle's day, that finds a different set of findings or the other verdict |

`drift` needs git to count anything. A missing git, or a `--root` that is not a repository, exits 2 with that sentence: the environment is missing, so blaming the revision would be a lie.

A stone is point-in-time, and `drift` is what keeps it from lying quietly. A release is a claim with a receipt, and `release` is what keeps the claim and the receipt from disagreeing.

## Exit codes and output

| code | meaning |
| --- | --- |
| `0` | clean: every gate passed |
| `1` | findings: the run is a report, not a crash. A refusal the tree caused counts here, including `retire` blocked by a live proof |
| `2` | usage or environment: an unreadable registry, a missing argument, a missing tool |

`--json` prints the same data the human output renders. For `check` the shape is:

```json
{
  "ok": false,
  "findings": [
    { "gate": "back-dates", "where": "back.json:profile-flag", "msg": "until 1.9.0 passed (at 2.0.0) with no decision" }
  ]
}
```

The human output is one line per finding, `gate: where: message`, followed by a count of findings and gates. A clean run is one line.

## What the gates do not decide

Two things in the spec are review matter rather than gates, because a gate cannot see them from the tree alone:

- **A date moved later.** The gate refuses a passed `until` with no decision, and it refuses a tombstone that died early with no decision. A date moved later before it passed is visible in the diff of `back.json` and in the `decision` field, which is the record an auditor reads.
- **A release that retires something.** The convention is that the changelog names what it retired (`retires: profile-flag`), so the version that removed a thing is a grep rather than an archaeology dig. The `release` verb checks the version, the dated heading, and the announcement; it does not read the registry.

Both are stated in the spec so that a reviewer knows what to look for, and both are cheap to add later without changing the grammar. [Evidence and tombstones](/backstruct/evidence/) is where the review half is written down.
