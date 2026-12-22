---
permalink: discussions/announcing-v1.0.3/
layout: default
title: "v1.0.3: a bundle judged by a second run"
description: a digest proves the bytes are the ones the manifest names, not that the verdict is the tool's - verify re-runs the audit.
version: 1.0.3
---

# v1.0.3: a bundle judged by a second run

The evidence bundle shipped with one documented way to check it: `cd evidence && sha256sum -c SHA256SUMS`. That proves the files are the ones `manifest.json` names. It does not prove the report is what this tool says about this tree.

The attack is three edits and no cleverness. Delete the finding from `report.json`. Set `ok` to `true`. Recompute the digests in `manifest.json` and `SHA256SUMS`. `sha256sum -c` passes clean, and every other check in the repo agreed with it, because nothing looked at the bundle again after writing it. A digest binds bytes to bytes, not a verdict to a run.

`verify <bundle>` judges what a digest cannot:

- **the bundle's arithmetic** - every digest against the bytes, the manifest against `SHA256SUMS`, the manifest against the report's project, spec, version and date, `ok` against the length of `findings[]`, and every finding against the `{gate, where, msg}` shape a reader needs. A file the bundle holds but does not list is `bundle-stray`.
- **its subject** - the registry and the fixture receipt the bundle copied must still be the tree's. If they are not, the report is about a registry that has since moved, and the answer is `bundle-drift`: cut a fresh bundle instead of re-judging a stale one.
- **a second run** - `check --today <the bundle's own day>` in a fresh process, compared finding for finding. The bundle's own date is used because dueness moves with the clock: a bundle from yesterday re-judged today would differ for a reason that is not a defect.

The third check is the one that matters. Against a laundered bundle whose digests are all consistent, it is the only judge left, and it fires: *the second run found 1 finding, the bundle records 0*. Against a bundle the tool just wrote, it says the bundle reproduced its report - and it says *reproduced*, never *authentic*, because there is no signature and no trust anchor in the loop. `verify` binds a bundle to a run of this tool, which is exactly what it can prove.

Nine cases in `tests/tool.test.cjs` walk it, including the laundered bundle with every digest recomputed and a tree that moved under a fixed registry. Both were confirmed by mutation: disabling the second-run comparison fails the laundering case, and disabling the `ok`-against-`findings[]` check fails the arithmetic case.

One limit is written down rather than papered over: `verify` needs the tree the bundle names. A bundle carried to a machine that does not hold that tree is refused (`bundle-drift`), not pronounced clean.
