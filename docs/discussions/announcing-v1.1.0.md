---
permalink: discussions/announcing-v1.1.0/
layout: default
title: "v1.1.0: a green run that judged nothing"
description: every verb and every gate now has a second run behind it, and a dozen surfaces that passed while judging nothing refuse by name.
version: 1.1.0
---

# v1.1.0: a green run that judged nothing

backstruct 1.0.0 froze a grammar. This is the release that asks the next question of it: when a run says PASS, did anything get judged?

The patches that answer it - 1.0.1, 1.0.2 and 1.0.3 - were staged in this repo and never published to npm, so they ship together here. Nothing in them is withdrawn; their own paragraphs are in the changelog, above the 1.0.0 section. This post is the shape of the whole.

**The bundle.** An evidence bundle shipped with one documented way to check it: `cd evidence && sha256sum -c SHA256SUMS`. That proves the files are the ones `manifest.json` names. It does not prove the report is what this tool says about the tree, and the attack is three edits and no cleverness: delete the finding from `report.json`, set `ok` to `true`, recompute the digests. `sha256sum -c` passes clean. `verify <bundle>` judges what a digest cannot - the bundle's arithmetic, its subject (the registry and receipt it copied must still be the tree's), and a second run in a fresh process dated to the bundle's own day, compared finding for finding. It says *reproduced*, never *authentic*: there is no signature and no trust anchor in the loop.

**The runs that came back clean without judging.** A proof could be a symlink out of the tree, or a URL; a scan rule could match no file; a fixture spec could name a path on the machine; a flag could sit on a verb that never read it; `--root ""` judged the working directory; a pipe where the registry belongs hung the run with no output. Each of these exited 0 over something no one had asked it to judge. They refuse by name now, and the refusals say what to do instead.

**The verbs.** `check`, `plan`, `trace`, `fixtures`, `retire`, `page`, `drift`, `release` and `verify` were exercised by hand and never by CI, which is the same defect one level up: a refusal that stops refusing still exits 0. A battery in `tests/tool.test.cjs` builds a tree for each verb and asserts the exit code and the message, mutation-tested so that disabling the digest comparison or weakening the `--version` guard reds it.

**The gates.** A verb walked is not a gate judged. `tests/mutation-sweep.sh` silences one gate at a time in a copy of the tree and runs the batteries under it: a gate whose mutation leaves the suite green is uncovered, and the sweep says so by name. Its first run found `bundle-manifest`, a gate that appeared in the suite only inside a `doesNotMatch` - four tamper cases name it now, each a tamper `sha256sum -c` cannot hear.

**The write that named another file.** `page --md outdir/x.md` with `outdir` a link into `docs/` wrote `docs/x.md` and printed `wrote outdir/x.md`: the write followed the link, the report did not, and a caller looking for what changed was sent to a file that holds nothing. An in-tree link in the target is refused by name now, with the spelling to use instead; the same fix closed five reads - the registry, the drift state, the receipt, the changelog, and the tool's own version - that blocked forever on a pipe, the last of them before `argv` was even read.

**The version.** `check` compared every `until` against a version that fell back to `0.0.0` when `package.json` named none - or named `banana`. A tree at 5.0.0 with an unreadable manifest passed, because every deadline was in the future by construction. It is a `back-dates` finding at `package.json` now, `--version` supplies the number, and a `date` project needs none. If your CI was green over a tree with no version, it was green over a gate that never ran, and this release will tell you so on the next run.

**What does not change.** SPEC 1. A `back.json` written against 1.0.0 is read here without an edit. `ok` still means "the verb ran" for the answer verbs, and a registry that is mid-repair is still a plan you can print. What moved are exit codes that were wrong - a run that judged nothing reporting success - and the JSON gained fields (`drift --json` carries the commit and the version it compared) rather than changing the ones it had.

The evidence bundle also gained a documented recipe (recipe 8 in `docs/recipes.md`: judge a bundle somebody sent you), and `docs/start.md` walks one flag from its record to its tombstone with every command's output captured from a real run.
