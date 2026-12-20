---
permalink: /
layout: default
title: backstruct docs
description: The rewind schema: a registry, a set of gates and a verb set for everything a project carries for compatibility - with tombstones.
nav_order: 1
---

backstruct is the tool that answers a question every repository eventually fails to answer: **what are we still carrying for compatibility's sake, when does it die, and what replaced it?**

It exists because legacy is not usually removed - it is forgotten. A flag stays because a customer might use it, a page keeps a redirect because a link might exist, a fixture keeps an old version because a test needed it once. Six months later nobody knows which of those are load-bearing. backstruct makes each one a record with a date, a code location, a proof, and a replacement - and then checks that the record is true.

## The three files

| file | what it is |
| --- | --- |
| `back.json` | the registry: entries (carried, with an `until`) and tombstones (dead, with a `died`) |
| `BACKSTRUCT: <id>` | a comment at the code location, so `grep` finds the claim where the code is |
| `back/index.md` | the human surface, generated - what we carry and what we have retired |

## Adopt it in three steps

```bash
npm i -D github:dhaupin/backstruct
node bin/backstruct.mjs page          # writes back/index.md - start with an empty registry
node bin/backstruct.mjs check         # seven gates, and it will tell you what is missing
```

An empty registry passes. That is deliberate: the format asks only for what a new project can honestly say on day one, which is the only day anyone ever adopts a tool like this.

## What it will not do

It will not delete your legacy for you, and it will not decide what is safe to remove. `retire` refuses while the proof still exists, because **you cannot retire what something still proves is alive** - and when you overrule it, it writes a tombstone naming the version it died in, so the next person finds an answer instead of a 404.

Read the [CLI](./shell-cli/) for the verbs, or the [/back](./back/) page for this project's own inventory.
