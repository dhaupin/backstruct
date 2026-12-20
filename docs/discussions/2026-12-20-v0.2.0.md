---
permalink: discussions/announcing-v0.2.0/
layout: default
title: "v0.2.0: evidence you can verify offline"
description: The audit bundle, separation of duties, a deterministic report, and a registry entry for this repo's own rename.
version: 0.2.0
---

# v0.2.0: evidence you can verify offline

backstruct 0.2.0 is the release where the evidence half stops being a promise. The registry and the gates were already there; what shipped now is the paperwork an auditor asks for, produced by the tool instead of by a person with a spreadsheet.

## The audit bundle

`check --evidence <dir>` writes the bundle: the registry as it stood, the fixture receipts, the run's findings, and a `manifest.json` with a sha256 digest per file. The same digests land in `SHA256SUMS`, so the whole bundle verifies with a command that has existed for decades:

```bash
backstruct check --evidence evidence/
cd evidence && sha256sum -c SHA256SUMS
```

Tampering shows up as a mismatch. No server, account, or service is involved, which is the point: an audit that needs a vendor is an audit that cannot outlive the vendor. [Evidence and tombstones](/backstruct/evidence/) has the file-by-file description.

## Separation of duties

A solo repository stays lean: `retire` records who removed the thing and moves on. A team can now pass `--approver <who>`, and the verb refuses when the approver and the owner are the same person. The tombstone records both names, so the answer to "who agreed to this" is in the record instead of in a chat log.

```bash
backstruct retire profile-flag --version 2.0.0 \
  --decision dhaupin/coreforge#412 --approver @reviewer
```

## A deterministic report

The findings are now ordered by place and then by gate. Two runs over the same tree print the same bytes, which is what makes the output diffable in CI and safe to attach to a review.

## A page that moved, recorded

This repository's own registry is no longer empty. The CLI page moved from `/shell-cli/` to `/cli/`, and the old permalink redirects to the new one. That is a `rename` entry with a proof: `tests/docs.test.cjs` asserts that the old page is gone, that the new page is served at its new path, and that the redirect is still declared. If the redirect is ever dropped, the test fails before a reader finds a 404.

*Later the same day: the shell took `/shell-cli/` back for its own CLI reference. The redirect was dropped and `cli-page-rename` was retired into a tombstone - which is the tool's answer to exactly this, recorded in `back.json` rather than in a post.*

It is one entry, and that is honest. A registry of three entries that a gate checks is worth more than a `DEPRECATED.md` with forty that nobody reads.

## Docs

The docs now describe backstruct rather than the shell it was stamped from: [the registry file](/backstruct/registry/), [the gates](/backstruct/gates/), [evidence and tombstones](/backstruct/evidence/), and [how to adopt it](/backstruct/how/). The landing and the shared why, what, and how pages were rewritten to match.

## Upgrading

Nothing to migrate. The registry grammar did not change, and every existing entry keeps working. `--evidence` and `--approver` are additive, and the sort only changes the order of a report that was already deterministic per entry.
