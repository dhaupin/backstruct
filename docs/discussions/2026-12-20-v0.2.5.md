---
permalink: discussions/announcing-v0.2.5/
layout: default
title: "v0.2.5: the precision a record claims"
description: a path:line location is checked at that line, and a folder is no longer a runnable proof.
version: 0.2.5
---

# v0.2.5: the precision a record claims

Two small findings, both the same shape: a field accepted at a precision the tool did not honor.

## A line number is a claim

`code` accepts `path` or `path:line`. The line was parsed and then ignored - the check only asked whether the annotation was somewhere in the file. So this passed:

```json
"code": ["lib/a.mjs:9"]
```

with the annotation on line 1. A record that writes a line is claiming that line, and the whole point of the schema is that a claim is checked or refused. It is checked now, and when the annotation has drifted the finding says where it actually is:

```text
back-code: back.json:legacy-thing: code location lib/a.mjs:9 - the annotation is at lib/a.mjs:2
```

Writing `path` without a line is still fine, and is the right choice when you do not want line edits to be load-bearing.

## A folder is not a proof

`proof: "lib"` passed because the directory exists. A proof is something you can run - or, for a docs page, read. A directory is neither, and accepting one meant any path in the tree counted as evidence. A directory proof now has to carry an `index.md`; a file, a test, a script, or a URL is unchanged.

## How to check it

```bash
npm test                     # 105 tests
node bin/backstruct.mjs check --root examples/demo
node bin/backstruct.mjs --version
```
