---
permalink: discussions/announcing-v1.0.1/
layout: default
title: "v1.0.1: the runs that came back clean without judging"
description: ten silent passes found by walking the tool's own surfaces - a proof that was a link, a scan that reached no file, a page written outside the repo, and a flag the verb never read.
version: 1.0.1
---

# v1.0.1: the runs that came back clean without judging

1.0.0 froze the contract. This patch came from walking the tool the way a host would, looking for the one thing a gate must never do: pass without judging anything.

Ten runs did exactly that.

A `proof` could be a URL. `resolve` reads `https://host/proof.json` as the path `https:/host/proof.json`, which passes the containment test, and the gate skipped its existence check for anything with a scheme - so an entry could carry a link instead of a proof and pass with no evidence at all. SPEC 1 already said a proof is a path inside the tree; the loader says so out loud now.

A `scan` rule that matched no file judged nothing. The loader checked the glob's shape, and only the tree can say whether there is anything under it. `src/**` after a move to `lib/` scanned nothing, found no annotations, and the tree looked clean. `back-code` reports it.

`plan` ran the gates to compare dates and then threw the findings away, so a registry `check` refused could still print a tidy plan - and a row whose proof path was a typo looked retirable for the same reason. The headline names the count now, and `--json` carries the findings.

A fixture `spec` could be a URL or any path on the machine, because `npm pack` and `pip download` both accept one: `spec: "file:///etc/passwd"` made the tool read and digest a file the tree never named. A spec is a package or a `./`-relative artifact the tree carries.

A key stated twice in one object was silently last-wins. The file showed two claims and handed the tool one, so the diff a reviewer approved was not the registry that ran. The loader walks the raw text and refuses the second key.

`page --md ../back.md` wrote the page beside the repo, reported success, and left the docs untouched. `--md` and `--html` must resolve inside the tree.

A newline in `project` rewrote the generated page's frontmatter, because the name is rendered into it. The loader refuses a control character there.

And a `~~~` fence was scanned as a claim, so a docs page that taught the annotation with a tilde fence produced a finding against itself; a backtick block inside a tilde block closed the outer fence. Both spellings count now, and a fence is closed only by its own marker.

A flag the verb does not take was a no-op. The parser refused a flag the tool does not know, and let every other one through: `check --state drift.json` printed PASS over a state it never compared, `plan --evidence out` wrote no bundle, `trace --md out.md` rendered nothing. For a caller reading the exit code, that is a verdict over a question it was asked to judge and did not. One table says what each verb reads, and a mismatch exits 2 naming the verb that does read it.

An empty value was read as the default. `--root ""` - a shell variable that was never set - resolved to the working directory and judged a tree nobody named, at exit 0; `--approver ""` recorded no approver while the caller believed they had signed; `page --md ""` reported the page rendered and wrote no file. An empty value is a usage error now, and the message says why.

Nothing in SPEC 1's grammar changes. What changes is that the loader and the gates refuse the shapes that let a claim go unread - which is the whole job, and the reason a green run is worth reading.
