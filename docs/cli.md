---
permalink: cli/
layout: default
title: The backstruct CLI
description: check, plan, trace, fixtures, retire, page, drift, release and verify - what each verb reads, what it refuses, and what each exit code means.
nav_order: 2
---

# The backstruct CLI

Every verb takes `--root <dir>` (default `.`) and `--json`. Exit codes are part of the contract: **0 clean, 1 findings, 2 usage or environment**. A verb that finds something wrong exits 1 with a report, because a report is not a crash. The split matters for `retire`: a refusal the tree caused (a proof that still runs, an approver who is also the owner, an entry with no `replace`) exits 1, and a refusal the call caused (no `--version`, an id the registry does not have) exits 2.

`backstruct --help` prints the verbs and flags, one line each, and exits 0 without reading anything.

## Where the version comes from

`--version <v>` if the call passes one, else `version` in `<root>/package.json`, else none. With no readable version there is nothing to compare an `until` with, and a comparison that cannot be made is not a pass: `check` reports `back-dates: package.json: no readable version`, the bundle records `version: null`, and `plan` says `not due - the tree names no version to compare` rather than inventing a date. A version the scheme cannot read (`"version": "banana"`) earns the same finding. A tree that is not a package passes `--version`, or sets `untilScheme: date`, which needs no version at all.

## Refusals, and what a machine sees

A flag takes its value as `--flag value` or `--flag=value`, a value flag is stated once (`--root a --root b` is a usage error naming both, because a run that took the second judged only that one, at exit 0), an empty value is a usage error (`--root ""` is an unset variable, not a request - it used to resolve to the working directory and judge a tree nobody named), the verb may sit anywhere among the flags, and a flag the tool does not know is a usage error rather than something to ignore: `--evidance out` exits 2 instead of quietly running `check` and reporting a clean tree nobody audited. A name that begins with `--` is a flag to the parser, so a registry whose old name is one goes after the separator: `backstruct trace -- --preset`.

With `--json`, a refusal is data on stdout and nothing on stderr:

```json
{ "ok": false, "error": { "message": "proof lib/a.mjs still exists - the old path is still exercised; delete the proof first, or --force", "code": 1 } }
```

`code` is the exit code the same refusal produces, so a CI job can branch on the number and still show the sentence. Without `--json` the same sentence goes to stderr, prefixed `backstruct:`.

An unexpected internal error is exit 2 with one sentence and a link to the issue tracker, never a stack trace in a user's terminal. Set `BACKSTRUCT_DEBUG=1` to get the stack when you are the one debugging it.

### What `--json` prints, verb by verb

Every verb prints one object, and `ok` is always on it, so a caller branches on `ok` before it branches on the shape. `ok` means "clean" for the verbs that report (`check`, `fixtures`, `drift`, `release`, `verify`) and "the verb ran" for the verbs that act or answer (`plan`, `trace`, `retire`, `page`).

| verb | shape |
| --- | --- |
| `check` | `{ ok, findings[], evidence? }` - `evidence` is the bundle path, present only with `--evidence` |
| `plan` | `{ ok, findings[], entries[] }`, each entry `{ id, kind, until, due, proofLive, blocked }`. `plan` runs the gates to compare dates, so the findings it found are reported rather than thrown away: a plan printed over a registry `check` refuses reads as an authoritative list |
| `trace` | `{ ok, matches[] }`, each the entry plus `state` and the `matched[]` reasons |
| `fixtures` | `{ ok, findings[], materialized[] }`, each `{ id, registry, spec, file, sha256 }` |
| `retire` | `{ ok, retired }` - the tombstone it wrote; it refuses a `--version` before the entry's `since`, because a tombstone cannot die before its entry was born and `check` reds one that does |
| `page` | `{ ok, wrote[], entries, tombstones }` |
| `drift` | `{ ok, findings[], commit, version }` - the commit and the version the state doc named, which are what was compared |
| `release` | `{ ok, findings[] }` |
| `verify` | `{ ok, bundle, files[], date, reproduced, registry, cutBy, judgedBy, findings[] }` - the bundle it judged, the files it hashed, the day the bundle was cut, how many findings reproduced, and the tool version that cut it and the one that judged it |

The rule behind the table is that `--json` renders the same data the human output does, no less: a run that materializes three fixtures and prints three lines has three entries under `materialized`, and a run that writes a bundle names where it went. `drift` is the sharpest case: its human line names the commit and the version it agreed with, and an object of `{ ok, findings }` cannot tell a stone compared against this commit from one compared against another, so both values are in the object.

Before any gate runs, the loader checks the registry's grammar and refuses a registry that breaks it - a duplicate id, an id no annotation could match, an unknown `kind`, an entry with no `owner`. That refusal is exit 2, because the gates report on a tree and a registry the loader cannot trust has no tree to report on. [The registry](/backstruct/registry/) lists the rules.

## The registry verbs

Five verbs read the registry and act on it.

| verb | reads | does |
| --- | --- | --- |
| `check` | `back.json` + the tree | runs the seven gates and names `file:line` for every finding |
| `plan` | `back.json` + the version | lists what is retirable now and every reason `retire` would refuse, not just the first: no `replace`, a proof that still runs, an early death with no `decision`. A row that is only waiting on its date says so - `early death needs --decision (due 2.0.0)`, or `not due until 2.0.0 - the decision on the record allows an early death` when the decision is already there - which is not a refusal, because an early death is allowed once the `decision` is recorded. A row with a decision and a date still ahead used to print only the other blockers, so `proof still runs` read as the one thing in the way. A row whose entry the tree is not yet old enough to retire says so (`the tree is at 1.10.0, before since 2.0.0`), because `retire` refuses that death and no `--decision` lifts it - the row used to offer a decision that could not work. A tree that names no version cannot be placed before or after an `until`, so the row says that instead of claiming an early death. In a date project the comparison is against today, so a date still ahead is an early death like any other |
| `trace <name>` | `back.json` + the tree | answers "what happened to this?" for a live entry or a tombstone, and says why it matched: the id, the old or new name, the `why`, a code path, a migration's file, a proof, a fixture spec, the `file:line` an annotation sits on, the `decision` that retired it, its `since`/`until`/`died` date, or the person who owns, approved or retired it - so `trace acme/repo#412` finds the retirement that decision made, and `trace 2.0.0` finds what dies there. The search is exact and case-sensitive; a query that only misses on case names the records it would have found instead of claiming nobody wrote them down |
| `fixtures` | entry `fixtures` | materializes the old version itself and records its digest |
| `retire <id>` | `back.json` + the proof | refuses while the proof still exists, then writes an append-only tombstone |

`retire` needs `--version <the version that removes it>`, dated in the project's own scheme (`2.0.0`, or `2027-01-01` when `untilScheme` is `date`), and it refuses while the proof file still exists. Overrule it with `--force` only when you have removed the old path, and record why with `--decision <link>`, `--by <who>`, and `--why <sentence>`. Set `--approver <who>` to sign the retirement; the verb refuses when the approver and the owner are the same person. Dying before the entry's `until` is allowed, and needs `--decision`: the tombstone records the date it skipped, so `back-order` can judge it later. The shape it writes is [the tombstone section of the registry page](/backstruct/registry/#the-tombstone). It writes under a lock beside the registry (`back.json.lock`) and refuses while another run holds it: the verb reads the whole file, judges it, and writes it back, so two runs at once each read the registry before the other's rename and the second write carried the first one's tombstone back. A lock left by a killed run is reclaimed when its pid answers no signal.

`check --evidence <dir>` writes the audit bundle: the registry, the fixture receipts, the run's findings, and a `manifest.json` with a sha256 digest per file and the name and version of the tool that wrote it. `sha256sum -c SHA256SUMS` in that directory proves the bytes are the ones the manifest names; `verify <dir>` goes further and re-judges the verdict with a second run, because a report edited to `ok: true` with its digests recomputed passes every hash check ever written. The bundle owns exactly five names (`back.json`, `receipts/fixtures.json`, `report.json`, `manifest.json`, `SHA256SUMS`); a directory holding anything else is refused rather than written into, so `--evidence .` cannot scatter files through a repo. [Evidence and tombstones](/backstruct/evidence/) explains what the bundle is for.

## The surface verbs

Four verbs render or judge a surface. `page` is the only one that reads the registry; `drift` and `release` judge a document against a tree and need no registry at all, and `verify` judges a bundle against both.

| verb | reads | does, or refuses |
| --- | --- | --- |
| `page` | `back.json` | writes `back/index.md` and, with `--html` or `--md`, one more surface. It refuses an output path that is the registry itself, the version manifest, or inside `.backstruct/` - the ledger is the only copy, and `page --md back.json` used to overwrite it with a table, while `page --html package.json` overwrote the file every date is judged against and reported `wrote package.json` - and refuses `--md` and `--html` naming the same file. Those tests are made on the file the write would land on, not the path it spells: `back/index.md -> ../back.json` overwrote the ledger and printed `wrote back/index.md`, and two links to one file reported two writes. A directory standing where a page belongs is refused with the errno, not thrown as an internal error. A page is generated output, so it also refuses to replace a file that does not name `backstruct page` as its author: `--md docs/index.md` used to overwrite a hand-written page and print `wrote`. The author has to be in the head, under the page's own H1, because a doc that only quotes the header while explaining it is not the tool's output. Pass `--force` when the file really is a page this tool should take over |
| `drift --state <doc>` | `commit:` and `version:` lines | refuses a state doc that names no commit, is more than `--max-behind` commits behind, names a commit that is not an ancestor of HEAD, or disagrees with the packaged version. A `commit:` line that names a ref (`HEAD`, `main`, a branch) is refused by name: a ref names whatever it points at later, so a doc pinned to one never drifts. Both values are read from their own line, so a bare `commit:` or `version:` is "names no commit" / "names no version" and never borrows the next line's word. The version is the whole token on the line, not its longest version-shaped prefix: `version: 1.2.0.1` was read as `1.2.0` and agreed with a tree that never had `1.2.0.1` |
| `release` | `CHANGELOG.md`, `package.json` (or `--version`), `docs/discussions/` | refuses a top heading that names another version, a dated heading with no entries under it, an `[Unreleased]` carrying entries under a dated heading (a mid-cycle one above the dated headings is what the section is for), or a version with no announcement; `--version` names the version being released and is refused when it disagrees with the manifest |
| `verify <bundle>` | the bundle + the tree at `--root` (default: the current directory) | re-judges an evidence bundle: every digest against the bytes, the manifest against `SHA256SUMS` and the report, `ok` against `findings[]`, the bundle's registry against the tree's, and then a second `check` dated to the bundle's own day, compared finding for finding. Says *reproduced*, never *authentic*. It takes one path: a second word is a usage error, not a silently dropped argument. |

`drift` is how a point-in-time document stays honest: a stone that cannot name its commit cannot be compared, and one that falls too far behind HEAD is a description of a tree that no longer exists. "Behind" means on the same line of history: a commit on a sibling branch is not behind HEAD, it is elsewhere, and the stone it names describes commits this tree never had. It compares commits and not the working tree, so uncommitted changes are not a drift - the state doc you are checking is usually one of them. A shallow clone cannot count what it did not fetch, and the finding says so instead of calling the commit unknown. `release` is how a version stays honest: the package version, the top changelog heading, and the announcement post are three statements of one fact. The heading's date has to be a day on the calendar - `2026-13-01` matched the shape and was called dated - and the post has to carry text: a file that is frontmatter and nothing else announces nothing, so it is a finding like a missing post - and the same rule holds for the changelog, where a dated heading with no entries under it (sub-headings alone count as none) is a release whose notes say nothing. The post's filename is matched as a whole version token: `v0.2.1` is not satisfied by `v0.2.10`, by `v0.2.1.1`, or by `v0.9.0-rc.1` for `0.9.0` - the boundary closes a dotted suffix as well as a digit, because `v1.0.0.1.md` announced `1.0.0` for a while. The leading `v` is a spelling, not part of the version, so `1.0.0.md`, `v1.0.0.md` and `announcing-v1.0.0.md` are the same announcement. Every metacharacter of the version is escaped - a build-metadata version like `1.0.0+build.7` used to match nothing, so its own post read as "no post".

## The flags

Every verb reads the shared flags: `--root`, `--registry`, `--version`, `--json`, and `--help`. A flag only one verb reads is refused by every other verb, by name, with the verb that does read it: `check --state drift.json` used to print PASS over a state it never compared, and now exits 2 saying `drift reads it`.

| flag | verb | what it changes |
| --- | --- | --- |
| `--root <dir>` | all | the tree to read (default `.`) |
| `--help`, `-h` | all | print the verbs and flags and exit 0; `backstruct help` is the same |
| `--registry <file>` | registry verbs | the registry to read (default `back.json` under `--root`) |
| `--dir <dir>` | `fixtures`, `check`, `verify` | where fixture receipts live (default `.backstruct/fixtures`); the prune only deletes what `fixtures` writes - the receipt and one `<id>--<registry>--<spec>` directory per fixture - so a directory holding anything else is refused rather than emptied |
| `--evidence <dir>` | `check` | write the audit bundle: the registry, the fixture receipts, the report, `manifest.json` and `SHA256SUMS` (an empty directory, or a previous bundle) |
| `--version <x.y.z>` | `check`, `release`, `drift`, `retire` | the version this tree is at - the one a gate compares a date against, and the one `drift` compares a stone with; `retire` reads it as the version that removes the entry |
| `--approver <who>` | `retire` | record who signed; refuses when the approver is the owner |
| `--by <who>` | `retire` | who signs the retirement (default: the entry's `owner`) |
| `--decision <ref>` | `retire` | the issue, ADR, or PR that justifies the removal |
| `--why <text>` | `retire` | the reason recorded in the tombstone |
| `--force` | `retire`, `page` | retire while the proof still exists; let `page` take over a file it did not generate |
| `--html <file>` | `page` | also write the HTML surface |
| `--md <file>` | `page` | also write the docs page, frontmatter included |
| `--state <doc>` | `drift` | the point-in-time document to compare against the tree |
| `--max-behind <n>` | `drift` | how far behind HEAD a stone may sit, as a whole number (default 25) |
| `--changelog <file>` | `release` | the notes to read (default `CHANGELOG.md`) |
| `--pkg <file>` | `release` | the manifest carrying the version (default `package.json`); resolved against `--root`, and an absolute path is taken as given |
| `--discussions <dir>` | `release` | where announcement posts live (default `docs/discussions`) |
| `--today <yyyy-mm-dd>` | `check`, `plan`, `fixtures`, `drift` | the date a gate compares against and the date a receipt carries (default: today); a date the calendar does not have is usage, same as inside `back.json` |
| `--json` | all | print the data the human output renders |
| `--version` | none | with no value, print the tool's own version and exit |

Every path a flag names resolves against `--root`, not the directory you happen to be in, so `page --root ../tree --md docs/back.md` writes into that tree. `page --md` and `page --html` refuse a target outside it: a generated page is a file in this repo, and `--md ../back.md` used to write the page beside the repo while reporting success.

`--today` exists so a gate can be tested against a fixed date instead of the clock, and so a backfill can ask what a tree looked like on the day an entry died. The receipts print the date they used.

## Running it on this repo

```bash
node bin/backstruct.mjs check
node bin/backstruct.mjs plan
node bin/backstruct.mjs trace cli-page-rename
node bin/backstruct.mjs check --evidence evidence/
node bin/backstruct.mjs verify evidence/
```

`check` on a clean tree prints one line: `backstruct check: PASS (every entry has a date and a proof, and every code claim matches the tree)`. On a finding it prints one line per finding, sorted by place and then by gate, so two runs over the same tree produce the same bytes.

## The gates

`back-dates`, `back-code`, `back-proof`, `back-target`, `back-silent-alias`, `back-order`, and `back-tombstone` are the seven registry gates. `back-proof` also carries the fixture checks: a materialized artifact is verified against its receipt there. `drift-*` and `release-*` belong to the two receipt verbs. [The gates](/backstruct/gates/) has the exact semantics and the message each one prints.

Two of them are worth explaining here, because they are the ones that fire on a project that thinks it is healthy:

- **`back-code`** runs in both directions. An entry with no annotation fails, and an annotation with no entry fails. A registry that drifts from the code in either direction is a registry that lies.
- **`back-tombstone`** refuses a retired thing with no `died` version or no `replace`. A tombstone that cannot say what took its place is not a tombstone, it is a hole with a label.

## Offline

`fixtures` writes a receipt with the artifact's digest, and `check` verifies that receipt without touching the network. A receipt that is not `{"fixtures": {...}}` - `5`, `null`, `[]`, `{}` - is refused by name: read as an empty receipt it would let the prune delete the artifacts beside it, and read as data it crashed the reader. An airgapped tree can prove what it carries; only materializing a new fixture needs a registry.

An empty registry passes. That is deliberate: the format asks only for what a new project can honestly say on day one, which is the only day anyone ever adopts a tool like this.

## What it will not do

It will not delete your legacy for you, and it will not decide what is safe to remove. `retire` refuses while the proof still exists, because **you cannot retire what something still proves is alive** - and when you overrule it, it writes a tombstone naming the version it died in, so the next person finds an answer instead of a 404.

Read [the registry file](/backstruct/registry/) for the grammar, or the [/back](/backstruct/back/) page for this project's own inventory.
