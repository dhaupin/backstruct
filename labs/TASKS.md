# Tasks

The rolling work log for backstruct. Every session appends a dated entry; the log is the memory.

## Initial stamp

- Stamped from the coreforge shell. Replace the landing (`web/src/pages/Home.jsx`), the docs home (`docs/index.md`), and the tagline/description in `site.config.js`.

## 2026-12-20 - the site says what the tool does

- Identity: tagline, description (inside the 165-char meta window), and the wordmark accent; nav relabelled `Kit` to `Style guide`.
- Landing rewritten: hero, the registry/annotation code sample, three claims, the seven gates, the tombstone, the verbs, and the closing CTA.
- Shared why/what/how pages rewritten for backstruct; the landing links to docs-only pages by absolute URL, because a `/registry/` link is a dead route on the landing.
- Docs: new `registry.md`, `gates.md`, `evidence.md`, `cli.md`; overview rewritten; nav grouped; `shell-cli.md` became `cli.md` with `redirect_from: shell-cli/`.
- CLI: `check --evidence <dir>` writes the audit bundle (`manifest.json` + `SHA256SUMS`); `retire --approver` refuses when the approver is the owner; findings sorted by place; the annotation scan ignores markdown fences and inline code spans.
- Registry: the first real entry, `cli-page-rename`, proven by `tests/docs.test.cjs`; `page` regenerated `back/index.md` and `docs/back.md`.
- Release: 0.2.0, dated changelog, `docs/discussions/2026-12-20-v0.2.0.md`.
- Fixed the CI hole: `poststruct` is pinned in devDependencies, so the shipped-tree audit step can install it. The audit is clean at `--max-warnings 0`.
- SPEC: gate count and conformance path corrected; `page`, `drift`, `release` named as additive surface verbs.

## 2026-12-20 - the docs build ran, and it found lies

- Ruby 3.3.14 + bundler now live at `/workspace/.tools/ruby` (micromamba, conda-forge, plus the conda gcc toolchain so `bigdecimal` and `json` build), gems at `/workspace/.tools/gems`. `npm run docs` builds; the sandbox needs `PATH=/workspace/.tools/ruby/bin:$PATH` and `BUNDLE_PATH=/workspace/.tools/gems`.
- Docs lane verified locally: 12 pages, and `/shell-cli/` emits a canonical + meta-refresh redirect to `/cli/`. No broken internal links (the only hits are template strings in the search script).
- `docs/Gemfile.lock` is committed, with `ruby` and `x86_64-linux` added to PLATFORMS so the CI lane resolves on any runner. `docs/_site` and `.jekyll-cache` are ignored.
- Corrections the build exposed: `check --evidence` tells you to run `sha256sum -c` *inside* the bundle directory (the names are relative, so the old hint failed from the repo root); the registry example said `"project": "coreforge"`; `back-silent-alias` was described as catching renames, which the gate does not; the fixture example now uses `left-pad@1.3.0` instead of this family's own package.

## 2026-12-20 - the pages a reader actually sees

- Served the landing and the built docs and read them: the defects were all rendering, not prose.
- Landing: the shared-content renderer had no table support, so `/what` printed a page of pipes where the field and gate tables should be. `web/src/components/markdown.js` now draws tables (header row + separator, `.table-scroll` wrapper), with `tests/markdown.test.cjs` pinning the shape and the "a pipe in prose is not a table" case.
- Docs: `* { margin: 0 }` in the layout left every paragraph flush against the next; `docs/assets/site.css` restores the rhythm and lets a table fit a phone.
- Docs: five pages began with prose and no `h1`. All eleven now open with their title.
- `page`: the empty-table placeholder was a row of hyphens, which kramdown reads as prose - `/back/` printed the tombstone header as a paragraph. The placeholder is `| none | ... |`, and the docs copy of the page keeps its own heading.
- Count coherence: the CLI has eight verbs, and the site said five. Taglines, chips, README, SPEC, and the home page now say eight, with the five-registry/three-surface split spelled out; `docs/cli.md` groups `page` with `drift` and `release` as the surface verbs, matching SPEC section 5.
- `_headers`: the CSP is same-origin only now (no Cloudflare Insights, no Google Fonts), which is what the privacy page claims.
- Gates: 50 tests, `coreforge check` 30 gates green, `sync:check` clean, prerender audit clean.

## 2026-12-20 - CI disagreed with the gates, and CI was right about where to look

- The push went to `staging` and then `main`, and both `test` runs failed at the tree gates while `npm run gates` passed locally. The difference was a step, not the code: `test.yml` wrote `poststruct.config.json` at the repo root to arm the prose pack for its own poststruct audit, and the `SHIPPED` gate reads that file too, so the pack loaded twice and poststruct refused the collision. Reproduced locally by writing the same file: the gate fails; delete it and it passes.
- The duplicate audit step is gone. The `SHIPPED` gate arms the pack and holds it to `--max-warnings 0`, so the lane loses nothing but the collision.
- Worth passing upstream: the shell template ships that step, so every site stamped from this coreforge hits the same collision on its first CI run.

## 2026-12-20 - the docs URL was a link to nothing

- With both lanes green, checked the published URLs: `https://docs.backstruct.pages.dev` answers GitHub Pages' 404 for every path, and the deploy log names its environment as `https://docs.creadev.org/backstruct/` - the family's Pages site, where a project lives under its repo name.
- Fixed the identity, not the DNS: `docs.host` is `https://docs.creadev.org`, `docs.baseurl` is `/backstruct`, and `docs.url` is the two joined - the shape the DOCS URL gate documents for a Pages project site. `npm run sync` writes the baseurl into `docs/_config.yml`.
- That exposed the second half: with a non-empty baseurl, every root-absolute link in `docs/` is missing its prefix. The DOCS LINKS gate refused all 21 by name. The docs-only pages now carry `/backstruct/...`, which is what the shell's own template pages do (`__DOCS_BASEURL__/...`), and the shared pages keep `/x/` because sync prefixes them for the docs copy and the landing needs the landing form.
- Verified in the browser at the real baseurl (`/tmp/preview/backstruct` -> the built site): sidebar, assets, the `/back` page, and the `/shell-cli/` redirect all resolve.

## 2026-12-20 - the docs listed the verbs and half the flags

- Diffed `backstruct --help` against `docs/cli.md`: the eight verbs were right, but six flags the help prints (`--registry`, `--dir`, `--changelog`, `--pkg`, `--discussions`, `--today`) were on no page. Added a flags table to `docs/cli.md` - flag, the verb that reads it, what it changes - and checked each row against the parser rather than the help text (`--today` sets the date every gate compares against; `--dir` moves the fixture receipts; `--by` defaults to the entry's owner).
- Read the published docs and landing page by page: 11 docs pages and 7 landing routes, each with exactly one `h1`, tables rendered, no leaking fences or pipe rows.

## 2026-12-20 - upstream answered, and the reproduction now passes

- Filed the two upstream findings: coreforge #322 (a docs identity is never checked against the host that serves it - backstruct shipped a 404 docs URL with every gate green) and coreforge #323 (`check-shipped` prepends the prose pack a tree's own config already names, and poststruct <= 1.6.0 refuses the duplicate).
- poststruct 1.6.1 landed on staging (the pack self-collision fix). Re-ran the exact reproduction that failed CI - write the root `poststruct.config.json` naming the prose pack, then `coreforge check`: `SHIPPED: PASS` now, and still PASS with the file gone. The tool dedupes by resolved path, so #323 is a hardening ask for the gate rather than a live failure; the duplicate CI step stays gone either way, because the gate owns that audit.

## 2026-12-20 - the site moved to its own host

- The landing serves at `https://backstruct.creadev.org` now. `url` in `site.config.js` was `https://backstruct.pages.dev`, so the change is one field plus `sync`: the baked canonical, `sitemap.xml`, the `robots.txt` `Sitemap:` line, the Open Graph URLs, and the docs footer's Terms/Privacy/Web links (`site_url` in `docs/_config.yml`) all derive from it.
- The docs stayed where they were (`docs.creadev.org/backstruct`); the site now matches the family's shape rather than carrying the Pages subdomain it was stamped with.
- The tree's own `release` verb refused the change until it was a release: `Unreleased` cannot carry entries while 0.2.0 is dated. So 0.2.1: both manifests bumped, the notes dated, and `docs/discussions/2026-12-20-v0.2.1.md` written and listed on the discussions index.

## 2026-12-20 - the tarball, read before anyone else reads it

- `npm pack` said eight files, and two of them were `labs/TASKS.md` (this log) and `labs/prd-backstruct.md`, while `CHANGELOG.md` - the release surface - was absent. `files` now names the PRD alone (SPEC links to it) and the changelog: twelve files, 24.8 kB packed.
- Installed the tarball into an empty directory and ran it: `--help`, `check`, `plan`, `trace`, `page`, and `retire` all behave, and `retire` still writes the tombstone with `decision`/`approver`/`why` and then makes `check` refuse the un-migrated annotation. That is the loop the docs promise, proven from the published bytes rather than the working tree.
- The example that ships could not run: `examples/coreforge.back.json` points at coreforge's own paths, which is fine as a shape and useless as a first run. Added `examples/demo/` - one entry, the code, a proof - and `tests/examples.test.cjs` pins it: check PASS, plan, the proof, and the retire loop closing.
- `package.json` gained `repository`, `homepage`, `bugs`, `keywords`, and `author`; the README's relative links became absolute, because npm renders them and GitHub resolves them, and only the second was true before.
- `npm publish --dry-run` is clean: `backstruct@0.2.1`, tag `latest`, twelve files. Nothing is published to the registry yet - `npm view backstruct` is a 404 - so 0.2.1 carries these changes rather than a 0.2.2.

## 2026-12-20 - labs stays home

- Cut `labs/prd-backstruct.md` from `files` too. The PRD is a living document and the log is a notebook; a package that ships them turns every edit into a published change and every rando line into something a reader may quote. `npm pack` is eleven files: `bin`, `SPEC.md`, `README.md`, `CHANGELOG.md`, `examples/`.
- `SPEC.md` linked the PRD as `./labs/prd-backstruct.md`, which would 404 in the tarball. Absolute now, the same way the README's links went.
- AGENTS.md said "this repo is a site, not a package", which stopped being true the moment `npm pack` had something to say. It now names both surfaces and the rule: `labs/` never ships, and `examples/demo/` ships so it is tested.

## 2026-12-20 - hardening pass: the edges (0.2.2)

- Probed the CLI adversarially before changing anything: flags before the verb, flags with no value, unknown flags, non-array `entries`, `null` entries, `scan` without `glob`, duplicate ids, ids with dots or capitals, unknown kinds, missing per-kind fields, `--json` on refusals, symlinked directories, `--evidence` into a dirty directory, `release` against `v0.2.10`. Twelve real defects, one of them a crash on `--today`.
- The biggest gap was normative, not a bug: SPEC §2 said ids are unique and match a pattern, §3 gave each kind an extra field, and nothing enforced either. The quiet case was an id the annotation regex can never match - the entry looks healthy and enforces nothing. The loader now refuses the registry (exit 2) and the per-kind fields are findings under the gate that owns the subject.
- The shipped reference registry was itself non-conformant: `tree-1.5-1.7` (dots), two `key` entries with no `migration`, and a demo `surface` with no `deprecatedIn`. Fixed - an example that fails the tool's own rules teaches the wrong thing.
- `retire` now writes `since`/`until` into the tombstone, which is what `back-order` always wanted: an early death is judgeable after the entry is gone. It also refuses an early death without `--decision`, dates `--version` in the project's scheme, and writes the registry through a temp file and a rename.
- `tests/edges.test.cjs` holds all of it: 22 tests, one per edge, each asserting the exit code and the sentence.

## 2026-12-20 - stability pass before publish (0.2.3)

- Second adversarial sweep, this time aimed at the first `npm i -g`. Four things a stranger would have hit: `--version` exited 2 (the flag only meant "the version that removes this entry"), `trace` searched four fields and not the proof/code/fixture/annotation locations the verb table promised, `page --html` published registry values unescaped (a `what` with a script tag ran), and `drift` without git blamed the revision instead of the machine.
- Smaller ones: an unreadable scanned file crashed the scan, a fixture spec shaped like `--registry=...` went straight to `npm pack` as an argument, and `retire` on a symlinked registry replaced the link with a regular file.
- Every verb now runs inside one guard: an unexpected error exits 2 with a sentence and a report link, no stack trace; `BACKSTRUCT_DEBUG=1` brings it back.
- `--version` prints the tool's version from the installed package, not from `--root`. The verb count stays eight - it is a flag, not a ninth verb.
- Publish checks: tarball 11 files, `bin` mode 755, no `prepack`/`prepare` to break `npm publish`, README links absolute, no post-Node-20 APIs, global install runs `check` on the demo. `tests/edges.test.cjs` is 33 tests now.

- Publish-path work: added `prepublishOnly` (`npm test && npm run sync:check`) so the battery rides every publish, then ran `npm publish --dry-run` and watched it fail 2 of 86. The cause was npm exporting `npm_config_dry_run=true` to lifecycle scripts, which the fixtures test inherited and which made the nested `npm pack` a no-op. Fixed at the source (the `fixtures` verb drops that one variable; a write verb must not inherit a dry run) and in the suite (spawn with a sanitized env). `npm publish --dry-run` is green now, 11 files.
- `coreforge update --check` reports four shell docs this site never took (`connectors`, `release-lanes`, `shell-cli`, `theme`), and `shell-cli` declares `permalink: shell-cli/` while this site's `docs/cli.md` redirects from it. Taking the update would collide with the site's own CLI page and contradict the `cli-page-rename` entry. Filed upstream rather than taken: the update lane should notice a permalink collision and keep the file in `.coreforge/updates/`.

## 2026-12-20 - dates and silence (0.2.4)

- Third sweep, aimed at "where does it look like it is checking and is not". The date cluster was the big one: `since` was neither required nor parsed, `deprecatedIn` and a `data` move's `from`/`to` were unchecked, a tombstone's `died` was never read, the order of a record was not checked, and a calendar date was a regex. Under it, the version parser returned `[0,0,0]` for garbage, so an unreadable date compared as "long ago" or "not yet" silently, whichever made the record look fine.
- The glob grammar was two characters enforced by nobody: `?`, `[]`, `{}`, `!` and `..` were literals, so a rule using them scanned nothing and reported a clean tree. The loader refuses them now.
- Loader gaps of the same class: `project` missing (page printed `undefined`), `scan` missing (blind run, clean report), `fixtures` wrong type (internal error instead of a named refusal), tombstone with no `what`.
- Release broke on quoted YAML: `version: "0.2.4"` read as "names no version".
- `--evidence <file>` printed PASS then `internal error: EEXIST`; now a usage error before the verdict, and the bundle is written before the verdict so a PASS has its evidence.
- Fixed my own 0.2.3 regression: `trace` matched every annotated entry for any needle.
- 103 tests now (edges 42, dates 6, release +1, fixtures 4).

## 2026-12-20 - claimed precision (0.2.5)
- `code: ["path:line"]` was parsed and then ignored: the check only asked whether the annotation was anywhere in the file, so a record claiming line 9 passed with the annotation on line 1. Checked at the line now, and the finding names where the annotation actually is.
- `proof: "lib"` passed because the directory exists, which makes any folder a runnable proof. A directory proof now needs an `index.md`; a file, test, script or URL is unchanged.
- 105 tests.

## 2026-12-20 - the shell takes /shell-cli/ back

- dhaupin/coreforge#335 resolved on our side: the shell's own `docs/shell-cli.md` now owns `/shell-cli/`, `docs/cli.md` dropped `redirect_from: shell-cli/`, and `cli-page-rename` was retired into a tombstone at 0.2.5 (decision recorded there). The site is two days old; there are no inbound links worth a redirect.
- The proof for that entry (`tests/docs.test.cjs`) was deleted, because a proof of a claim that no longer holds is not a proof. `tests/pages.test.cjs` replaces it: `/cli/` is the backstruct page, `/shell-cli/` is the shell's, nothing redirects the old name, and the rename is a tombstone.
- Found while doing it: `back/index.md` and `docs/back.md` say "generated, do not edit", but nothing regenerated them on the way to CI and `sync:check` does not cover them - so a retire could land with the published /back page still advertising the entry as carried. That is exactly what happened for a few minutes here. `tests/pages.test.cjs` now regenerates into a temp root and compares byte-for-byte; it failed on the stale file before it passed.
- `coreforge update` taken: added docs/shell-cli.md, connectors.md, theme.md, release-lanes.md; merged build:web/build:verify/doctor and pinned coreforge 1.9.0. Nothing site-owned was overwritten; the drop is empty.
- The four shell docs are deliberately not in `docs/_data/nav.yml`: the menu is about backstruct, and the shell reference is for whoever maintains the repo.

## 2026-12-20 - the surfaces that claimed more than they did (0.2.6-0.2.8)

- Fourth sweep, aimed at "what does this surface promise, and does the code do it". Three of them did not. `check` could emit eight gate ids while every page said seven (`back-fixture` was in a paragraph, not the table); `/back` called itself the human face of the registry and hid `why` and a tombstone's `decision`; `--json` was documented as "the same data the human output renders" and dropped the materialized fixtures and the evidence path, while `plan` and `trace` printed a bare array instead of the one report format. All three fixed in 0.2.6, with a test per promise (the gate ids must equal the documented seven in both directions).
- `scan[].comment` was documented - "the comment form is the scan rule's business" - and never read: the scan matched `BACKSTRUCT:` anywhere on a line, so a rule could declare `#` for Python and mean nothing, and a name in a string literal counted as a claim. Required and enforced now (the marker must precede the token), and the docs say plainly what a line scanner cannot do. 0.2.7.
- `proof: {a:1}` reached `.split()` and surfaced as "internal error: this is a bug in backstruct" - a bad registry reported as the one thing the tool promises never to do. `what`, `why`, `owner` and `replace` took numbers and objects that rendered as `[object Object]` on `/back`. Every rendered field must be a string now, `code` an array of strings, `resolves`/`userFacing` booleans, and `null` still means "nothing here". 0.2.7.
- The fixture cache had two owners: one directory per (entry, registry) meant two versions of one package shared a tarball and the receipt could name the wrong one; the directory was cleared before the pack, so a failed re-run lost the artifact it could not replace; and the receipt accumulated fixtures nobody declared any more. One directory per fixture, staged downloads moved into place on success, undeclared receipts pruned with their directories. 0.2.8.
- Fam parity, checked and mostly fine: `packstruct lint /nope --json` exits 0 with an empty result, `poststruct --json` ignores `--json` when dist/ is missing, `packstruct --help` is an unknown flag. None of those are backstruct's to fix; noted for the family pass.
- 115 tests (json 2 new, fixtures 7, edges 44, pages 3).

## 2026-12-20 - the things a stranger hits first (0.9.0)

- Fifth and sixth sweeps, aimed at the first hour of someone who did not write it: what does the front door do, and does each verb keep the promise the previous one made. `-h` was an unknown verb; `--help` was honoured but a request the tool treated as an error, and the help named no docs and no default. Fixed, plus the first error a new tree prints now points at the registry format instead of at "SPEC 1 section 2".
- `--root <file>` walked to nothing and nothing is a clean tree, so a typo in a CI variable read as PASS - the worst failure mode this tool has. The root must be a directory that exists; a `--registry` that is a directory says so instead of printing `EISDIR`.
- `plan` reported `blocked: null` for an entry with no `replace`, and `retire` refused it on the next command: one blocker checked, four possible. Every reason is a blocker now, in retire's order (no replace, proof still runs, not due, early death with no decision).
- `retire` wrote only the `--decision` flag into the tombstone, so retiring an entry that already recorded `decision: "ADR-9"` produced `decision: null` and spliced the entry out - the record was lost at the moment it mattered most. The entry's decision is the default now, and an early death that was already argued for does not need the argument twice.
- `release` printed `undefined has a dated changelog entry and an announcement` and exited 0 for a manifest with no version: `undefined === undefined`. A release gate that passed on the one tree it could not check.
- A prerelease is a version: `release` and `drift` truncated `1.0.0-rc.1` to `1.0.0`, so a tree at a candidate could not have a matching heading, post, or stone. One version pattern, prerelease and build metadata included.
- A `code` location behind a symlink said "no annotation here", which sent you looking for something that was there; it says the annotation is behind a link the scan will not follow.
- A file where an output directory belongs surfaced as `internal error: ENOTDIR ... this is a bug in backstruct`. `page`, `fixtures` and the evidence bundle name the path and exit 2.
- `back-target` refuses a `replace` that names the entry's own id.
- Two of the fixes were documentation: the SPEC, `docs/registry.md` and the landing copy promised that one annotation covers a contiguous block and its last line is a `code` location, which the line scanner never did - the pages say what the scan does now, including no symlinks and no `node_modules`/`.git`. The README gained the install line a published package needs, lost a demo path that only existed after install, and lost a claim about this repo's registry that stopped being true when its last entry was retired.
- 129 tests (edges 52, release 10, drift 7, gates 33, fixtures 7, pages 5, dates 6, markdown 3, examples 3, json 2).
- Seventh sweep, aimed at the publish itself: `npm pack` is 11 files and 35 kB (bin, SPEC, README, CHANGELOG, examples), a clean `npm i` of the tarball runs `check` on `examples/demo`, `-h` answers, and `retire` refuses while the demo's proof is still there. A real pypi fixture (`six==1.16.0`) materializes to a wheel with its digest, and `check` catches a tampered wheel and a deleted one under `back-proof` - the 0.2.8 fixture work, verified against the network instead of a stub.
- Two more found and fixed: a tombstone could be dated `died: 1.0.0` with `since: 2.0.0` - dead before it was carried, in the form that is meant to be the permanent record (`back-tombstone` orders the two now); and `--today 2026-02-30` was accepted because the flag was shape-checked while a registry date was calendar-checked, so a day that does not exist moved the anti-graveyard boundary.
- 131 tests (edges 54, gates 34, release 10, drift 7, fixtures 7, pages 5, dates 6, markdown 3, examples 3, json 2). Held for the manual first publish: `npm publish` (the tarball above is what it ships).

## 2026-12-20 - the receipt that outlived its own evidence (0.9.0, coreforge 1.9.0)

- Eighth sweep, aimed at the fixture cache, which is the one part of the tool that writes and deletes: a `receipt.json` that would not parse was read with a bare `try`/`catch` that returned an empty receipt, and the prune then deleted every directory the (empty) receipt did not account for. One truncated file - a crash mid-write, a merge conflict in a committed receipt - turned `fixtures` into "delete every materialized tarball, rewrite the receipt empty, exit 0, say nothing". A missing receipt is a first run; an unreadable one now names the file and exits 2, and a test corrupts the receipt after a real materialization and asserts the tarball is still there.
- The same verb reported a failed materialization as `cannot materialize npm:<spec> - no output`: `npm pack --silent` suppresses npm's own diagnosis, so a package that is not on the registry exits 1 with empty stdout and stderr. `--loglevel=error` (errors in, progress out) plus a reason-picker that prefers npm's sentence over the last line - which is the path to npm's log - so the finding reads `404 Not Found - GET https://registry.npmjs.org/...` or `notarget No matching version found`. Offline, the test drives the same path with a local spec that does not exist.
- 133 tests (fixtures 9).
- Family pass against coreforge 1.9.0 while hardening: seven issues filed on `dhaupin/coreforge` (#350-#356) and one PR (#357) into `staging` for the two that were text-and-path only - the printed `publish declare npm` remedy (which the parser reads as a directory named `npm`) and a relative `--pack` path that the consumer install could not find because it runs in a temp dir. Two of the seven were already fixed on `staging` and only missing from 1.9.0 (#353 doctor's residue leg, #354 `--help` running the verb); both were closed with that note. Still open and waiting on a decision: #350 (stack traces where a named refusal belongs), #351 (the docs nav is gated by nobody), #355 (the adopter publish lane hardcodes `--allow` while the shell's own lane uses `--allow auto`), #356 part 2 (a package 404 is called "registry unreachable").
- Docs content pass: four pages shipped on the live site with no way in - `/shell-cli/`, `/release-lanes/`, `/connectors/`, `/theme/` all answer 200 and the menu never named them, and `_data/nav.yml` still carried the starter comment. They sit under "The shell it rides" now, and every page the site builds is in the nav (checked both directions: 14 entries, no unresolved URL, no unnamed page). No gate could see this - `check-nav` asks whether a nav entry resolves, not whether a page is named - so the second direction went to coreforge#351 as evidence.
- Content checked against the tool: 8 verbs and 17 flags documented in `docs/cli.md`, all present in `--help`; 7 gate ids emitted, all 7 in `docs/gates.md`; the live docs index and all 14 pages answer 200.
- Ninth sweep, aimed at what the docs promise versus what the flag actually does, and at the markdown those promises live in. `--version` was documented for `retire` and `drift` while `check` and `release` read it as the version the tree is at - the flag CI needs most was the one the table omitted - and the help text named only the bare form. Both fixed; `--today` rescoped the same way (`check`, `plan`, `fixtures`).
- Two tables on the live site rendered wrong: a paragraph in the middle of the flag table (`cli.md`) and of the receipt-gate table (`gates.md`) made kramdown read every row after it as a second table, header row and all. Half the flags and half the receipt gates were listed under `--state` and `drift-version`. Moved the paragraphs below their tables and added a test that reads every `docs/*.md` and refuses a table with no header row - it found the second one (`gates.md:69`) after I had fixed the first by hand.
- `retire typo-id` asked for `--version` before it looked the id up: two round trips for one typo. The operand is checked first; both refusals stay exit 2.
- Verified end to end on the way past: the evidence bundle's `sha256sum -c SHA256SUMS` verifies with and without fixtures (3 files, receipts included), BOM-prefixed `back.json` loads, `spec: 2`, an unknown `kind`, a bogus `untilScheme`, an empty `scan`, a missing `scan`, and a glob with `[` are each refused by name.
- 135 tests (edges 55, markdown 4).
- The 0.9.0 announcement was the artifact that had fallen behind: it counted "eight" findings from the 0.2.8 rounds and stopped there, while the fixture-cache, retire-ordering, nav, table, and `--version` rounds had all landed since. It now carries "The cache and the docs" and a "What it does not change" section, so the post the user publishes with 0.9.0 says what 0.9.0 is. `backstruct release` still passes: 0.9.0 has a dated changelog entry and an announcement.
- The evidence bundle verified four of its five names. `manifest.json` carries a digest per file it lists and cannot list its own, and `SHA256SUMS` did not carry it either, so the document a reader trusts for the digests was the one `sha256sum -c` never checked - rewriting its `version` left `sha256sum -c SHA256SUMS` green. Its digest is in `SHA256SUMS` now (verified: a tampered manifest prints `manifest.json: FAILED`), the bundle message counts all four names, and the test asserts the list is exactly the bundle minus `SHA256SUMS`.
- `trace` could not be asked about a flag-shaped name. The parser reads `--preset` as an unknown flag, so the tool's own example registry (a flag alias) had a name `trace` refused; the separator worked but nothing said so. The unknown-flag refusal now names it for `trace` (`backstruct trace -- --preset`), the CLI page states it, and a test covers both halves.
- `back-order` was the clearest claim-vs-code gap left: the SPEC, `docs/what.md`, its `web/src/shared/what.md` source, and the landing's gate list all described a second rule ("a version bump that deletes an entry with no history record") with a `CHANGELOG.md:30` message shape - a changelog reader the tool never had. The gate has one rule, which `docs/gates.md` states correctly. Four surfaces corrected, and `npm run sync` regenerated `docs/what.md` from the shared source.
- The SPEC's section 6 message shapes used `back.json:<line>` for five gates while the tool prints `back.json:<id>` - and the SPEC's own exit-code paragraph demanded `file:line` for every finding. Both halves corrected; a new test parses the gate ids out of `bin/backstruct.mjs` and requires the SPEC table and both gates-page tables to list exactly those ids (negative control: renaming one row fails it).
- A tombstone date the scheme cannot read passed `check`. `back-tombstone` validated `died` and then guarded both order checks with `inScheme`, so `until: "banana"` (which `retire` writes from the entry) silently disabled `back-order` and reported clean. Both fields are findings now, and the SPEC's "not a date that compares as long ago" rule finally holds for tombstones.
- `retire` re-indented the registry: a 4-space or tab-indented `back.json` came back as 2-space from line one, burying a two-record change in a whole-file diff. The write reuses the file's own indent; verified the diff is now exactly the entry out and the tombstone in.
- Five surfaces (SPEC 7.8 example and rule, `docs/evidence.md`, `docs/registry.md`, `web/src/shared/what.md`) claimed a tombstone "has no `until`, because it is already dead" - while `retire` writes `since`/`until` into every tombstone and `back-order` compares `died` against it. All five corrected; `docs/gates.md` now says which dates `back-tombstone` reads.
- An unknown registry field was silently ignored: `unitl` for `until` (the gate then said "no until" instead of "you misspelled it"), a misspelled `fixtures` (the artifact claim vanished), `died` on a live entry, `owner` on a tombstone. The loader refuses by name now, with a Levenshtein near-miss hint (`did you mean "until"?`) and a specific sentence when the field belongs to the other record. Fields per record are constants; `approver` joined the string-typed set. Two bugs of my own surfaced while testing it: the hint filter destructured the wrong binding (`internal error: a is not defined`) and the root check printed `back.json: back.json:` - both caught by the manual pass, and both now covered by tests.
- `why` was documented as required (`docs/registry.md` marks it "yes", the thesis is "an owner, a reason, a proof, and a date") and never read: `why: null` passed every gate and rendered as `-` in the `/back` table. The loader refuses it beside `what` and `owner` now; SPEC section 2 says so, and a test covers it. The docs examples that would have failed the gate were fixed too: `how.md`'s step-3 entry and `registry.md`'s entry example had no `deprecatedIn` (a `surface` needs it), so the four-step adoption path handed the reader a `back-dates` finding on step 3 - and the landing's hero sample now carries `since`, `deprecatedIn` and `owner` so the `PASS` under it is true. A new test reads every `json` block in `docs/` and `web/src/shared/` and requires each kind example to carry its kind's field.
- `--help` listed 19 flags; `docs/cli.md`'s table listed 20. `--root` and `--help` were missing from the flags list, and `--html` was documented but unlisted while `--md` was listed. All three added; a test compares the two name sets so they cannot drift again (negative-controlled by deleting the `--html` line).
- `drift` accepted a stone from a sibling branch: `rev-list --count <stone>..HEAD` counts what HEAD has that the stone does not, so a diverged branch looked 2 commits "behind" and passed. It requires ancestry now (`merge-base --is-ancestor`), with a finding that says the stone describes a different line of history.
- `drift` and the evidence bundle invented a version: a tree with no `package.json` read as `0.0.0`, so `drift` said "the tree is at 0.0.0" and the bundle wrote that into `report.json`/`manifest.json`. `projectVersionKnown()` now separates the fallback (gates keep comparing against 0.0.0, so nothing is due) from the report (which says none / `null`).
- A shallow clone made `drift` claim a commit was "not in this tree's history"; the finding now names the shallow clone and says to fetch more.
- Docs: the drift paragraph says behind means on the same line of history, that drift compares commits and not the working tree, and what a shallow clone means; `docs/gates.md` says what `back-dates` does with no version; `docs/evidence.md` says the bundle records `null` then.
- Fixtures against the real registries: materialized `left-pad@1.3.0` from npm and `six==1.16.0` from PyPI in scratch trees. The digest check, the tamper finding, the restore on re-run, and the offline re-run keeping its receipt all behave as documented. Two defects: the offline message was npm's stack frame (`at ClientRequest.<anonymous> (…/node_modules/…)`) instead of the sentence, and a missing `npm` said `spawnSync npm ENOENT`; `whyFailed` prefers the registry's own line now and names a missing binary. Also `fixtures` findings said `where: old-pkg` while every other finding says `back.json:old-pkg`.
- `docs/evidence.md`'s receipt example had the old per-registry directory (`legacy-thing--npm/left-pad-1.3.0.tgz`); it is `legacy-thing--npm--left-pad-1.3.0/left-pad-1.3.0.tgz`, with the real digest of left-pad 1.3.0.
