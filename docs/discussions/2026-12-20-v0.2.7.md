---
permalink: discussions/announcing-v0.2.7/
layout: default
title: "v0.2.7: the fields the loader did not read"
description: the comment marker is required and enforced, and every field the tool renders has to be a string.
version: 0.2.7
---

# v0.2.7: the fields the loader did not read

The loader is the promise this tool makes before any gate runs: if it lets a registry through, the registry can be checked. Two fields got through that could not be.

## The comment form was decoration

`scan` takes `{ glob, comment }`, and the [registry page](/backstruct/registry/) says:

> The comment form is the scan rule's business, not the tool's: `//` for JavaScript, `#` for shell and Python, `<!--` for markdown.

The scan never read `comment`. It matched `BACKSTRUCT:` anywhere on a line, so:

- A rule could declare `#` for Python files and the marker meant nothing - the token was found either way, which made the field a comment about a comment.
- A name in a string literal counted as a claim: `const note = 'BACKSTRUCT: profile-flag'` was an annotation, and an entry could claim a code location that only ever appears in text.

The marker is required now, and enforced: it has to appear before the token on the line. A rule without one is refused at load, because a rule that does not say where a claim lives cannot tell a comment from a string. A Python tree declares `#`, a markdown tree declares `<!--`, and the scan reads the marker the rule names.

What a line scanner still cannot do is worth saying plainly, so the docs say it: a string that contains the whole comment form - `"// BACKSTRUCT: x"` - reads as a comment. A parser would know better; this tool reads lines, and the honest boundary is in the page rather than in a bug report.

## A registry could crash the tool

`proof: { "a": 1 }` reached `.split()` and came out as:

```text
backstruct: internal error: e.proof.split is not a function - this is a bug in backstruct, not in your registry
```

It was not a bug in backstruct. It was a bug in the registry, reported as the one thing the tool promises never to do. `what: 5`, `why: {}`, `owner: ["@x"]` and `replace: 4` did the quieter version of the same thing: they passed, and `/back` rendered `[object Object]` in a table cell a person is supposed to read.

Every field the tool renders, compares or hands to a shell is now required to be a string, `code` is an array of location strings rather than an array of anything, and `resolves` and `userFacing` are booleans - `resolves: "yes"` is not a claim about silence. `null` still means "nothing here", because a key move's `replace: null` is a claim: the key is gone and nothing took its place.

## The tests

One per finding: a rule with no marker is refused; a token with no marker in front of it is text, not a claim; a Python rule finds `# BACKSTRUCT:` and a markdown rule finds `<!-- BACKSTRUCT:`; `proof` as an object is a loader refusal and never an internal error; and `replace: null` on a key move still passes.
