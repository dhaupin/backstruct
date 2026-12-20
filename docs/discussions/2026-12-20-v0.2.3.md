---
permalink: discussions/announcing-v0.2.3/
layout: default
title: "v0.2.3: stable enough to publish"
description: trace answers for paths and proofs, a page cannot run the registry, a missing git is not a bad revision, and no verb prints a stack trace.
version: 0.2.3
---

# v0.2.3: stable enough to publish

The last pass closed what the gates promised. This one is about what happens when the tool meets a tree, a shell, or a machine that is not this one. The goal is that the first `npm i -g backstruct` has nothing surprising in it.

## A CLI has to answer `--version`

`backstruct --version` used to exit 2 with `--version needs a value`, because the flag meant "the version that removes this entry" and nothing else. Every CLI user types it. It prints the tool's version now, read from the installed package rather than from the tree being pointed at, so running it inside somebody else's repo still says `0.2.3`.

The verb count stays eight. This is a flag, not a ninth verb, because the spec's shape is worth more than the convenience of a synonym.

## trace answers for what you have

The verb table said `trace` covers "annotations, proofs, fixtures, other entries". It searched the id, the old name, the new name, and the reason - and nothing else. So `backstruct trace tests/old.test.cjs`, which is exactly the question "is anything still keeping this proof alive", printed the line about nobody having written it down.

It searches all of it now, and says which of them matched:

```text
live ledger-rename: lib/theme-pack.mjs -> lib/pack.mjs until 2.0.0 [code lib/theme-pack.mjs, annotation lib/theme-pack.mjs:12]
```

## A page cannot run the registry

`page --html` wrote registry values into a published page unescaped. A `what` containing `</td><script>alert(1)</script>` executed on the page; a `what` containing a pipe broke the markdown table beside it. Registry content is text to render, never markup to run, and both surfaces escape it now - including the markdown, because kramdown passes raw HTML straight through.

## The environment is not the tree

`drift` with no git installed reported `unknown revision 7930b83 - it is not in this tree's history`. The revision was fine. The machine was missing git. A missing tool is exit 2 with that sentence, and so is a `--root` that is not a repository.

Same shape of mistake elsewhere: a scanned file the tool cannot read is a `back-code` finding rather than a crash, a fixture `spec` shaped like `--registry=...` is refused instead of becoming an argument to `npm pack`, and `retire` writes through a symlinked registry instead of replacing the link with a regular file.

## No stack traces

Every verb runs inside one guard now. An unexpected error exits 2 with a sentence and a link to the issue tracker; `BACKSTRUCT_DEBUG=1` brings the stack back when you are the one debugging. A tool that ships to strangers should not hand them a `TypeError` and a line number in a file they never wrote.

## How to check it

```bash
npm test                                    # 86 tests, 33 of them edges
node bin/backstruct.mjs --version           # 0.2.3
node bin/backstruct.mjs trace docs/cli.md   # says why it matched
node bin/backstruct.mjs check --root examples/demo
npm i -g .                                  # then: backstruct check
```
