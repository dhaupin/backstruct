---
permalink: discussions/announcing-v0.2.8/
layout: default
title: "v0.2.8: the fixture directory that had two owners"
description: one directory per fixture, staged downloads, and a cache that is exactly the receipt.
version: 0.2.8
---

# v0.2.8: the fixture directory that had two owners

A fixture is the old version of a thing, materialized and digested, so a compatibility claim can be checked with the network off. The directory those artifacts live in had two owners, and neither of them was the receipt.

## Two versions of one package, one tarball

The cache directory was named for the entry and the registry - `<id>--<registry>` - so an entry that declared two versions of one package put both downloads in the same folder:

```json
"fixtures": [
  { "registry": "npm", "spec": "left-pad@1.0.0" },
  { "registry": "npm", "spec": "left-pad@1.3.0" }
]
```

Both tarballs landed side by side, and the file recorded for a spec was whichever one the directory listing happened to end with. The receipt then named an artifact that was not the spec's, and `check` verified a digest against the wrong file - passing when it should have failed, or failing when it should have passed. The directory is `<id>--<registry>--<spec>` now, and the download is the only thing in it.

## A failed re-run threw away the proof

The directory was cleared before the pack ran, so a re-run that could not reach the registry left an empty folder behind and a receipt pointing into it. That is the worst moment to lose the evidence: offline is exactly when the artifact is worth having.

The download now lands in `<dir>.staging` and is moved into place only when the pack produced a file. A failed run leaves the previous artifact, the previous digest and the receipt untouched, and says what it could not fetch. A successful run replaces the directory in one move.

## A cache is not an archive

The receipt accumulated. A fixture removed from the registry kept its receipt entry and its directory forever, and the human line reported a count of everything ever fetched rather than what the tree carries. `fixtures` drops receipts for fixtures nobody declares any more, and removes the directories they were keeping alive. `.backstruct/fixtures/` is now exactly the receipt, which is exactly the fixtures the registry declares - plus, when a run failed, the last artifact that did materialize.

## The tests

Three: two versions of one package get two directories and both digests verify; a re-run produces the same digests; and a broken manifest leaves the receipt and the artifact intact while the run reports the failure.
