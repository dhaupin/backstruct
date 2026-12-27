---
permalink: evidence/
layout: default
title: Evidence and tombstones
description: Run receipts, the decision that moves a date, separation of duties, and the audit bundle a reader can verify offline with sha256sum.
nav_order: 8
---

# Evidence and tombstones

An auditor does not ask whether something is deprecated. They ask four questions: who decided, when, on what evidence, and can you prove the record was not edited afterwards. backstruct answers all four from files in the repo, with no database, account, or service in the loop.

| question | the file that answers it |
| --- | --- |
| who decided | `owner` on the entry, `approver` and `retiredBy` on the tombstone |
| when | `since`, `until`, and the `died` version |
| on what evidence | `proof`, the fixture receipt, and the run's `report.json` |
| was it edited afterwards | the sha256 digests in the evidence bundle |

## Every entry is a record

An entry has an id, a before and after, a start, a death date, a reason, an owner, a proof, and the code that carries the claim. Nothing enters the registry without all of them, which is why the registry cannot become a list of names somebody meant to look at later.

## Run receipts

`backstruct fixtures` materializes each declared old version and writes a receipt:

```json
{
  "fixtures": {
    "legacy-thing:npm:left-pad@1.3.0": {
      "file": ".backstruct/fixtures/legacy-thing--npm--left-pad-1.3.0/left-pad-1.3.0.tgz",
      "sha256": "870c0fe1096223a58d4f8832d08a7e651ea2fcadb8e6877b2fdc26b662d481dd",
      "resolvedAt": "2026-12-20"
    }
  }
}
```

`check` reads that receipt and recomputes the digest, so a fixture that changed under its receipt is a finding. The directory is one per fixture - `<id>--<registry>--<spec>` - so two versions of one package never share a tarball, and the digest is the one `npm pack` or `pip download` produced for that spec. That is the difference between a claim that a shape still works and an artifact you can point at and re-digest. The receipt does not run the proof: it makes the thing the proof runs against reproducible and tamper-evident. The receipt is also the reason an airgapped tree can prove what it carries: only materializing a new fixture needs a registry.

## The decision that moves a date

A passed `until` fails the gate unless the entry carries a `decision`: an issue, an ADR, or a pull request that says why the thing is still being carried. Carrying something longer is allowed. Carrying it because nobody noticed is not.

The decision field is the record; the diff of `back.json` is the audit trail. A date that moves in a commit with no decision in the same commit is a drift a reviewer can see, and the gate refuses the case where the date has already passed.

## Separation of duties

A solo repo is lean by default: `retire` records the owner as `retiredBy` and moves on. A team turns the rule on by passing `--approver <who>`:

```bash
backstruct retire profile-flag --version 2.0.0 --decision your-org/your-repo#412 --approver @reviewer
```

The verb refuses when the approver and the owner are the same person - compared as handles, so `@Dhaupin`, `@dhaupin` and `dhaupin` are one identity and a capital letter does not sign your own retirement - and the tombstone records both names. That is the check an auditor actually looks for: the person who decided to remove something is not the only person who agreed.

## The evidence bundle

`check --evidence <dir>` writes the bundle an audit wants:

```bash
backstruct check --evidence evidence/
cd evidence && sha256sum -c SHA256SUMS
```

| file | what it is |
| --- | --- |
| `back.json` | the registry as it stood at the run |
| `receipts/fixtures.json` | the fixture receipts, when the tree has any |
| `report.json` | the run's findings, the version (`null` when the tree has none) and where it came from (`versionFrom`: `package.json` or `flag`), and the date |
| `manifest.json` | the project, the spec, the version (`null` when the tree has none), and a sha256 for each file it lists |
| `SHA256SUMS` | a digest for every file in the bundle but itself, in the form `sha256sum -c` reads |

Tampering shows up as a digest mismatch, and nothing about the check needs a server. The manifest cannot carry its own digest, so `SHA256SUMS` carries it: `sha256sum -c` covers every file in the directory but itself. The bundle is a point-in-time record, so it carries the run date; every other generated surface is deterministic.

### A digest is not a verdict

`sha256sum -c` proves the files are the ones the manifest names. It does not prove the report is what the tool says about the tree: a `report.json` edited to `ok: true` with its digests recomputed passes every hash check ever written, and so does a bundle whose findings were deleted before the sums were cut. Digests bind bytes to bytes, not a verdict to a run.

`verify` judges the three things a digest cannot:

```bash
backstruct verify evidence/
```

1. **The bundle's own arithmetic.** Every digest against the bytes, the manifest against `SHA256SUMS`, the manifest against the report's project, spec, version and date, `ok` against the length of `findings[]`, and every finding against the `{gate, where, msg}` shape the renderer needs. A file the bundle holds but does not list is `bundle-stray`. A directory standing where one of the five names belongs is refused before anything is unlinked, and so is a symlink: a bundle carries the bytes, not a pointer to them, and a `back.json` that was a link to the live tree used to verify as a copy of that tree. The bundle is written with `\n` endings, so a copy rewritten with CRLF (a Windows checkout, an editor) gets one finding that names the line endings instead of nine that blame the digests. The bundle records which file the registry was in (`report.registry`), so a tree that names it `alt.json` cuts a bundle that still re-runs and still drifts against the right file. And a bundle is never written inside `.backstruct/`: that is the tool's cache, the fixture prune owns everything in it, and git does not carry it.
2. **Its subject.** The registry, the fixture receipt and the version the bundle copied must still be the tree's. If they are not, the report is about a registry that has since moved, and the honest answer is `bundle-drift` - cut a fresh bundle rather than re-judging a stale one. The bundle records the registry's name, not the tree's path, so `verify` judges the tree at `--root` (default: the current directory). Standing in another tree used to read as a moved tree; the finding now compares the registry's `project` with the one the report names and says which it is, because a wrong working directory is not a stale bundle. The version is read the same way: a bundle whose `versionFrom` is `package.json` is refused when the manifest has moved since (`this bundle audits <project> at 1.5.0, the tree is at 1.7.0`), because the version is the axis every `until` is compared with - a receipt that still reproduces on a tree two releases past it is a green line about a tree that no longer exists. A version asserted with `--version` is the caller's, so the manifest cannot contradict it, and `verify --version 1.5.0` re-judges the recorded question on purpose.
3. **A second run.** `check --today <the bundle's own date> --version <the bundle's own version>` in a fresh process, compared finding for finding. The bundle's date and version are used because dueness moves with both the clock and the version: a bundle cut at 2.0.0 and re-judged at the manifest's 1.0.0 compares two different questions, and the difference would land on the bundle as if it had lied. This is the only check that catches a laundered verdict, and it is the one that makes the bundle evidence rather than a file.

A bundle whose report carries no readable date is refused rather than re-judged on today's: the difference would be the clock's, not the tree's. A bundle cut by a different backstruct version still verifies, and both the success line and any divergence name the two versions - a grammar that moved is a difference that is not the bundle's fault. A tree whose receipts live in a custom `--dir` must be verified with the same `--dir`, or the second run judges a different fixture set - and `verify` reads no `--today`, because the bundle's own date is the one it re-judges with.

Under `--json`, `verify` answers with the same facts the human line prints: `{ ok, bundle, files, date, reproduced, registry, cutBy, judgedBy, findings }`. `date` is the day the bundle was cut (the day the second run is dated to), `reproduced` is the finding count the report records, and `cutBy`/`judgedBy` are the versions - a bundle cut by one grammar and re-judged by another is a difference that is not the bundle's fault, so the object names both instead of leaving a consumer to parse the sentence.

`verify` says *reproduced*, never *authentic*. There is no signature and no trust anchor in the loop: it binds a bundle to a run of this tool, which is exactly what it can prove.

## Tombstones

Deleting a legacy thing leaves a hole, and a hole is where the next person wastes a day: they search for the old name, find nothing, and conclude either that it never existed or that it still works. A tombstone is the record left at the site of the removal, so the old name resolves to an explanation instead of to silence.

Three forms, all required where they apply:

1. **Registry tombstone.** `retire` appends the id, the kind, the `what`, the `replace`, the `died` version, the `decision`, the people, and the proof that justified the removal.
2. **Code tombstone.** A one-line comment where the code was, or at the top of the file that replaced it: `BACKSTRUCT-TOMBSTONE: profile-flag -> --preset, died 2.0.0`. It is a comment, not a shim, so it costs nothing at runtime and it is what a grep for the old name finds.
3. **Surface tombstone.** A `rename` or an `alias` whose old name is still served is already a tombstone with a redirect. When the old name is no longer served, the docs page keeps a stub: the old permalink, one sentence, and a link to the replacement. A 404 is a tombstone with the inscription sanded off.

The rules that keep a tombstone trustworthy:

- It is append-only. A tombstone is never edited, only superseded by a later one.
- It names the `died` version and the `replace`, and the gate refuses one that cannot.
- `trace <old name>` finds it, because the whole point is that the old name still answers "what happened to me".
- It is not an entry. `plan` never lists it, and its `since`/`until` are the dates the entry claimed when it died - kept so `back-order` can judge whether `died` came early, not a deadline, because the thing is already gone.

## Traceability of a version

A release that retires something should name it in the changelog:

```text
## [2.0.0] - 2026-12-19

### Removed

- `--profile` is gone; `--preset` replaced it in 1.10.0. retires: profile-flag
```

That convention turns "which version removed this, and on whose decision" into a grep. The [/back](/backstruct/back/) page is the other half: the generated list of what this project carries and what it has buried, built from the registry on every run, so it cannot disagree with the gate.

## The point

None of this needs a database. It is files, digests, and a gate, which is why it can live in the repo next to the code it describes and outlive the person who wrote it.
