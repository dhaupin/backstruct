---
permalink: discussions/announcing-v1.0.0/
layout: default
title: "v1.0.0: the contract, frozen"
description: the first release whose cut can be proved - a tag drives a lane that publishes over OIDC, attaches what it shipped, and checks the served bytes.
version: 1.0.0
---

# v1.0.0: the contract, frozen

0.9.0 was the first version on the registry. It went up from a laptop with a token, and the only thing standing between the tree and the registry was a test run. That is fine for a first cut and wrong for a version that promises not to change.

1.0.0 is the version that promises. SPEC 1 does not change here, and that is what the number means: a `back.json` written against 0.9.0 is read by 1.0.0 without an edit. What changes is how the release itself is produced.

## The cut is a lane now

`.github/workflows/publish.yml` is rendered from `release.publishers: ['npm']` in `site.config.js`, and it runs three jobs:

- **publish** - npm Trusted Publishing over OIDC. No publish token exists anywhere: the runner mints a short-lived identity, npm maps it to this repository through the trusted publisher, and the registry records where the bytes came from. The job refuses a tag that disagrees with the packaged version before it uploads anything, skips a version the registry already serves, and derives the dist-tag from the version so a prerelease cannot land on `latest`.
- **release** - the GitHub release is cut from the tag, its notes are extracted from the changelog section for that version, and the tarball the publish job packed is attached to it. Not re-packed, not polled: the same bytes.
- **verify** - the served tarball's sha512 is compared with the registry's own integrity metadata, and the release is checked against the tag's commit. A green publish step is not evidence on its own; this is.

The lane is `workflow_dispatch`-only until the tag trigger is declared. A tag is a declaration, and a re-pushed tag has to wait for the run in flight rather than race it, so that is a switch, not a default.

## What else is in it

The install copy stops apologising. Three surfaces told a reader to clone because the package was not on the registry yet; they name the published package now and keep the clone as the no-install path, which is what a person without npm actually needs.

The shell caught up with the installed coreforge. Three docs pages had carried `version: 0.2.5` in their frontmatter while the site was at 0.9.0 - a field no template reads and no gate checks, which is exactly why it drifted unopposed. It is filed upstream rather than fixed by hand: a page's version claim should be checked or should not exist.

And four worked examples stopped pointing at nothing. They cited `dhaupin/coreforge#412` and `dhaupin/backstruct#412` as a retirement `decision`, and neither issue exists. For a format whose argument is that a decision is a receipt, an example that resolves to a 404 is the wrong example; it reads `your-org/your-repo#412` now.

## What it does not change

The seven gates keep their ids and their meanings. The registry format is the same one 0.9.0 shipped. The verbs are the same eight. `check` still exits 1 on findings and 2 on a refusal the tree caused, and the refusal shapes in `SPEC.md` are unchanged.

If you are on 0.9.0, upgrading is a version bump with no migration: the tool reads the same file and answers the same way. The difference is that the next cut will be provable in ways this one could not be.
