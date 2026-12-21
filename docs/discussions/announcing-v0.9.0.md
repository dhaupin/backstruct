---
permalink: discussions/announcing-v0.9.0/
layout: default
title: "v0.9.0: the version you can install"
description: the first release meant to be installed, and what closed the gap between passing its own gates and being safe to hand over.
version: 0.9.0
---

# v0.9.0: the version you can install

0.1.0 through 0.2.8 were built and tested in place. This is the first version meant to be installed by someone who did not write it, so the rounds that led here were about the things a stranger hits first: the help text, the install, the exit codes, and whether the same tree twice produces the same bytes.

The entries below are the record. This post is the summary.

## What is in it

Every fix from 0.2.1 through 0.2.8, which is the hardening of a two-day-old tool into one that refuses what it cannot check: the date cluster, the glob grammar, the annotation scan, the fixture receipts, the loader's field types, and the surfaces that claimed more than the code did.

## What is new in this release

The rounds after 0.2.8 went looking for the places where the tool's manner and its behavior disagreed. The first eight are below, and the rounds that followed found the cache and the docs.

`-h` was the first flag anyone types and the only one that failed. It is `--help` now, the help names the docs and says what a bare invocation does, and the first error a new tree prints - no registry - points at the format instead of at a section number.

A `--root` that pointed at a file walked to nothing, and nothing is a clean tree, so a typo in a CI variable read as PASS. The root has to be a directory that exists now. A `--registry` that is a directory says so in one sentence rather than printing `EISDIR` from somewhere inside Node.

`plan` promised "what is retirable now" and reported `blocked: null` for an entry that `retire` refused on the next command, because it checked one blocker instead of all of them. It lists every reason now: no `replace`, a proof that still runs, and an early death with no `decision` - and a row is `RETIRE` only when its date has passed and nothing blocks it, while a row that is only waiting on its date says `not due yet` instead of disagreeing with the headline above it. `retire` also keeps the `decision` the entry already recorded - it used to ask for the flag and write only what the flag carried, so an entry that had already argued for its own death produced a tombstone with `decision: null` at the exact moment the record mattered most.

A prerelease is a version. `release` and `drift` truncated `1.0.0-rc.1` to `1.0.0`, so a tree at a candidate could not have a matching changelog heading, announcement, or stone. `release` also refused to pass a manifest with no version - it used to print `undefined has a dated changelog entry and an announcement` and exit 0, which is a release gate passing on the one tree it cannot check.

A `code` location that is a symlink is reported as one: the scan does not follow links, so the annotation behind one is invisible, and "no annotation here" sent you looking for something that was there. A file where an output directory belongs is a refusal that names the path, not `internal error: ENOTDIR ... this is a bug in backstruct`, which it is not.

Two of the eight were documentation. The SPEC, `docs/registry.md` and the landing copy all said one annotation may cover a contiguous block and that the block's last line is a `code` location. A line scanner cannot see where a block ends, so that was a promise `check` never kept - listing the last line was a finding. The three pages say what the scan does now, including that it does not follow symlinks and does not enter `node_modules` or `.git`. And the README, which is the front door of a published package, had no install line and a demo path that only existed after you had already installed it.

## The cache and the docs

A corrupt fixture receipt was the worst of them. `receipt.json` was read with a bare `try`/`catch` that returned an empty receipt, and the prune deletes every directory the receipt does not account for, so one truncated file - a crash mid-write, a merge conflict - turned `fixtures` into a delete of every materialized tarball, a rewrite of the receipt as empty, exit 0, and no message. A missing receipt is still a first run; an unreadable one is a refusal that names the file and touches nothing.

A failed fixture had the mirror-image problem. `npm pack --silent` suppresses npm's diagnosis along with its progress, so a package that is not on the registry exited 1 with empty output and the gate named no cause. The message carries npm's own sentence now - `404 Not Found`, `notarget No matching version` - rather than the path to its log.

`retire typo-id` asked for `--version` before it looked the id up, so a typo cost two round trips: add the version, then learn there is no such entry. The operand is checked first.

The docs had three defects, and no gate could see any of them. The nav still carried its starter comment, so four pages shipped reachable only by typing the URL. Two tables were split by a paragraph in the middle of them, and kramdown read every row after the paragraph as a second table with the first data row as its header: half the flags and half the receipt gates were listed under `--state` and `drift-version`. And `--version`, the flag CI needs most, was documented for `retire` and `drift` while `check` and `release` read it as the version the tree is at.

Each of those is a test rather than a promise now, and the table one is filed upstream: a docs linter that judges rows cannot see a table that lost its header.

## What it does not change

The gate set is the same seven, with the same ids and the same meanings. The registry format is tightened in two places, and both refuse a record the tool cannot read instead of accepting it quietly:

- A field the tool does not read is refused by name, with the field it probably meant. `unitl` is not a field, and an entry that spells it that way has no deadline - the old loader said "no until" and left the reader to guess.
- An entry must carry its `why`. `docs/registry.md` has always marked the field required and this release's own thesis is "an owner, a reason, a proof, and a date", but nothing read it: `why: null` passed every gate and rendered as a dash in the `/back` table.

So a `back.json` from 0.2.8 that carries a complete record passes here unchanged. One with a typo in a field name, a field that belongs to the other record, or no reason now stops at the loader with the record and the field named.
