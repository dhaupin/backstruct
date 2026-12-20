---
title: Why backstruct
description: Legacy is rarely deleted on purpose, it is forgotten. Why a registry with a death date and a runnable proof beats a DEPRECATED.md nobody reads.
nav_order: 4
---

Every long-lived repository carries two bodies: the thing it is now, and the thing it used to be. The second one is invisible. It lives in a rename nobody recorded, an alias that resolves forever because removing it might break somebody, a config key that is read but never written, and a temporary shim from three years ago that every new feature still routes through.

None of that is a style problem. It is a support problem with no inventory.

## The receipt

On 2026-12-19, auditing coreforge - the site shell this repo is stamped from - against its own published versions, a tree stamped by 1.5 to 1.7 went red after a clean `coreforge update`: three gates failed that had passed before the update. A tree stamped by 1.8 or later upgraded clean. The package was being downloaded 1,510 times a week.

Nothing in that repository said which old shapes still had to work. The upgrade matrix that found the break was built by hand, from npm, in one night. That is the exact information a registry is for: which pasts we support, until when, proven how, and what is safe to delete today.

The same audit found the family's naming rule in the wild. A renamed pack keeps a `renamedFrom` field so the old name fails and names the new one, because an alias that outlives its rename is a permanent second name for something that no longer has that name. The rule is right. What was missing was a place to keep the record, a way to prove the record still runs, and a gate that refuses to let it outlive its date.

## What a changelog does not answer

A changelog says what happened. It does not say what still has to keep working, or when you may stop. A `DEPRECATED.md` is closer, and it fails the same way: it is a list somebody maintains by hand, and nothing checks that it is true. The list says the old flag is deprecated; the code removed it last month. The page says the old URL redirects; the redirect was dropped in a cleanup. Nobody lied. The list stopped being read by anything but a human, and humans stop reading lists.

backstruct is the same idea with the two properties that keep it true: the registry is pulled from code in both directions, and every entry is runnable.

## Three properties

**Pulled from code, both ways.** An entry whose `code` locations no longer exist is stale and fails. A `BACKSTRUCT:` annotation in the tree with no entry is undeclared and fails. The registry cannot drift from reality in either direction, because the gate reads both halves. This is the property that turns a document into a claim.

**Runnable.** Every entry names a `proof`: a test, a fixture, a stamped tree that still exercises the old shape. Old versions materialize from npm or PyPI, old trees are stamped from frozen templates, old configs are checked in. A legacy path that cannot be run cannot be trusted, and it cannot be retired safely either, because nobody can show what breaks.

**Finite.** Every entry has an `until`, a version or a date. A passed `until` fails the gate. Moving it later needs a recorded `decision` in the same commit, so carrying something longer is allowed, but it lands in the diff as a choice somebody signed. The default state of legacy is dying, not maintained.

## What it costs to carry silently

The bill arrives in ordinary places. A reviewer cannot tell which of two code paths is load-bearing, so both get reviewed. An upgrade path breaks in the field because a shape three versions old was never in the matrix. A new maintainer reads the same file for a week before discovering that half of it exists for a customer who left. An agent asked to add a flag invents a fourth way to spell the same option.

A registry does not make any of that free. It makes it visible, bounded, and arguable, which is the difference between a decision and a habit.

## What it is not

It is not a changelog, and it does not replace one. It is not a codemod: it never rewrites your tree, it only tells you what is safe to rewrite. It is not a dependency graph, because it is about your own carried compatibility, not your dependencies' versions. And it is not a promise to keep everything forever, which is the failure it exists to end.

The next page, [what backstruct is](/what/), is the parts list. [How to adopt it](/how/) is the path from an empty registry to a green check.
