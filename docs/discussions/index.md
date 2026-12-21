---
permalink: discussions/
layout: default
title: Release Posts
description: Release posts for backstruct, one per version, beside the changelog they summarize.
---

# Release posts

One post per release, named `announcing-vX.Y.Z.md`, living in `docs/discussions/` beside the changelog it summarizes. The raw markdown is the announcement: view source, copy, strip the frontmatter, post.

## The conventions

- One file per release, named after the version.
- Frontmatter carries `permalink`, `layout`, `title`, `description`, plus `version`; the permalink is `discussions/announcing-vX.Y.Z/` with the trailing slash.
- Write the post against the released version, not the dev tree.
- The docs gates read these pages like every other docs page, and `backstruct release` refuses a version with no post.

## The posts

| version | date | title |
| --- | --- | --- |
| [1.0.0](/backstruct/discussions/announcing-v1.0.0/) | 2026-12-21 | The contract, frozen |
| [0.9.0](/backstruct/discussions/announcing-v0.9.0/) | 2026-12-20 | The version you can install |
| [0.2.8](/backstruct/discussions/announcing-v0.2.8/) | 2026-12-20 | The fixture directory that had two owners |
| [0.2.7](/backstruct/discussions/announcing-v0.2.7/) | 2026-12-20 | The fields the loader did not read |
| [0.2.6](/backstruct/discussions/announcing-v0.2.6/) | 2026-12-20 | Three surfaces that claimed more than they did |
| [0.2.5](/backstruct/discussions/announcing-v0.2.5/) | 2026-12-20 | The precision a record claims |
| [0.2.4](/backstruct/discussions/announcing-v0.2.4/) | 2026-12-20 | Every date, not just the deadline |
| [0.2.3](/backstruct/discussions/announcing-v0.2.3/) | 2026-12-20 | Stable enough to publish |
| [0.2.2](/backstruct/discussions/announcing-v0.2.2/) | 2026-12-20 | The edges: the loader refuses what it cannot check |
| [0.2.1](/backstruct/discussions/announcing-v0.2.1/) | 2026-12-20 | The site has its own address |
| [0.2.0](/backstruct/discussions/announcing-v0.2.0/) | 2026-12-20 | Evidence you can verify offline |
