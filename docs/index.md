---
permalink: /
layout: default
title: The rewind schema
description: "The rewind schema: a registry, a set of gates and a verb set for everything a project carries for compatibility - with tombstones."
nav_order: 1
---

# The rewind schema

backstruct is the tool that answers a question every repository eventually fails to answer: **what are we still carrying for compatibility's sake, when does it die, and what replaced it?**

It exists because legacy is not usually removed - it is forgotten. A flag stays because a customer might use it, a page keeps a redirect because a link might exist, a fixture keeps an old version because a test needed it once. Six months later nobody knows which of those are load-bearing. backstruct makes each one a record with a date, a code location, a proof, and a replacement - and then checks that the record is true.

## The three files

| file | what it is |
| --- | --- |
| `back.json` | the registry: entries (carried, with an `until`) and tombstones (dead, with a `died`) |
| `BACKSTRUCT: <id>` | a comment at the code location, so `grep` finds the claim where the code is |
| `back/index.md` | the human surface, generated - what we carry and what we have retired |

## Adopt it in four steps

```bash
npm i -D backstruct                  # or run node bin/backstruct.mjs from a clone
# write back.json: spec, project, untilScheme, scan, and empty lists
npx backstruct check                 # seven gates; an empty registry passes
npx backstruct page                  # writes back/index.md
```

[backstruct on npm](https://www.npmjs.com/package/backstruct) is the tool, [the website](https://backstruct.creadev.org) is the one-page pitch, and [the repo](https://github.com/dhaupin/backstruct) carries SPEC 1 and the registry this site renders at [/back](/backstruct/back/).

An empty registry passes. That is deliberate: the format asks only for what a new project can honestly say on day one, which is the only day anyone ever adopts a tool like this. [How to adopt it](/backstruct/how/) walks the four steps with the receipt each one prints.

## What it will not do

It will not delete your legacy for you, and it will not decide what is safe to remove. `retire` refuses while the proof still exists, because **you cannot retire what something still proves is alive** - and when you overrule it, it writes a tombstone naming the version it died in, so the next person finds an answer instead of a 404.

## Where to go next

- [Why backstruct exists](/backstruct/why/): the receipt from a real audit, and why a registry beats a DEPRECATED.md.
- [What it is](/backstruct/what/): the registry, the annotation, the gates, the verbs, the tombstone.
- [The life of an entry](/backstruct/start/): one flag from carried to tombstoned, with the output of every command.
- [The registry file](/backstruct/registry/): the field-by-field reference and the seven kinds.
- [The gates](/backstruct/gates/): every refusal and the message it prints.
- [Evidence and tombstones](/backstruct/evidence/): receipts, decisions, separation of duties, and the audit bundle.
- [The CLI](/backstruct/cli/): every verb, flag, and exit code.
- [/back](/backstruct/back/): this project's own inventory, generated from its registry.
