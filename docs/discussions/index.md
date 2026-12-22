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

| post | version | live |
| --- | --- | --- |
| [A bundle judged by a second run](/backstruct/discussions/announcing-v1.0.3/) | 1.0.3 | staged - not on npm yet |
| [The verbs get walked by CI](/backstruct/discussions/announcing-v1.0.2/) | 1.0.2 | staged - not on npm yet |
| [The runs that came back clean without judging](/backstruct/discussions/announcing-v1.0.1/) | 1.0.1 | staged - not on npm yet |
| [The contract, frozen](/backstruct/discussions/announcing-v1.0.0/) | 1.0.0 | 2026-12-21 on npm |
| [The version you can install](/backstruct/discussions/announcing-v0.9.0/) | 0.9.0 | 2026-12-20 on npm |
| [The fixture directory that had two owners](/backstruct/discussions/announcing-v0.2.8/) | 0.2.8 | staged - not on npm yet |
| [The fields the loader did not read](/backstruct/discussions/announcing-v0.2.7/) | 0.2.7 | staged - not on npm yet |
| [Three surfaces that claimed more than they did](/backstruct/discussions/announcing-v0.2.6/) | 0.2.6 | staged - not on npm yet |
| [The precision a record claims](/backstruct/discussions/announcing-v0.2.5/) | 0.2.5 | staged - not on npm yet |
| [Every date, not just the deadline](/backstruct/discussions/announcing-v0.2.4/) | 0.2.4 | staged - not on npm yet |
| [Stable enough to publish](/backstruct/discussions/announcing-v0.2.3/) | 0.2.3 | staged - not on npm yet |
| [The edges: the loader refuses what it cannot check](/backstruct/discussions/announcing-v0.2.2/) | 0.2.2 | staged - not on npm yet |
| [The site has its own address](/backstruct/discussions/announcing-v0.2.1/) | 0.2.1 | staged - not on npm yet |
| [Evidence you can verify offline](/backstruct/discussions/announcing-v0.2.0/) | 0.2.0 | staged - not on npm yet |

The live cell is the gate's vocabulary, two forms and no third: `<date> on npm` once the registry serves the version, `staged - not on npm yet` while it does not. Every published version from 0.9.0 up carries the first form; a version that is cut but not yet on the registry reads the second, and the 0.2.x rows read it because those shipped as repository cuts before the first npm publish, so there is no registry release to date and a date there would claim one that never happened.

Newest first, by version. The table is read by the `discussion` gate: a post with no row, a row with no post, a version cell that disagrees with the file it links, or a live cell outside the two forms fails the battery.
