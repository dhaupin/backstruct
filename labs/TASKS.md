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
- `plan` contradicted itself: the row label was `RETIRE` whenever `blocked` was null, while the headline counted `due && !blocked`. An entry with a decision, no proof and a future date printed `RETIRE` under "0 retirable now, 1 carried". The label now uses the same test as the headline, a carried row says `not due yet` when the date is the only reason, and the id column width follows the longest id. `docs/cli.md`'s plan row no longer lists "a date not yet due" as a retire refusal, because it is not one.
- README claims pass, line by line against the tool. Four were false: `fixtures` "runs the proofs" (it materializes and digests; nothing executes a proof), `retire` "removes the entry and its shim" (it removes the entry and prints what to leave), `page` "writes back/index.md" with no `--md`, and "every entry names its replacement" (a `key` move may record `null`, which the loader documents). Also: the kind list named six of seven, `fixtures` was missing from the verb enumeration that then counts it, and the install block pointed at an npm package that 404s today.
- Hardening, paths that leave the tree. The worst find of the session: `fixtures --dir .` **deleted the tree** - `back.json`, `package.json`, every source file - because the prune removes every entry the receipt does not account for. The cache now only prunes what `fixtures` writes (receipt + `<id>--<registry>--<spec>` dirs) and refuses anything else with exit 2 before deleting. Also: `proof: "../x"` made `check` PASS via `existsSync` outside the tree (loader refuses now, same for `code`); a receipt naming a file outside its cache is refused; a failed run no longer leaves its `.staging` dir; `relOf(ROOT)` returns `.` instead of `''`.
- Gaps: the SPEC said `fixtures` "runs the proofs" and described a test-run receipt (proof id, input shape, result, timestamp). The tool materializes and digests; the receipt is per artifact. Corrected SPEC 2, 7.2, 7.3 and the verb table rather than inventing a proof runner.
- QA `trace`: multiple matches with their reasons, tombstones, `--` ordering, empty needle refused ("trace needs a name"), no-match exit 0 with the "nobody wrote it down" sentence. No defects.
- QA `retire`: the full loop verified - refuses while the proof exists, `--force` overrides, tombstone keeps since/until/what/replace/proof/why, `decision: null` when none was needed, `check` then demands `BACKSTRUCT-TOMBSTONE:` and passes once it is there. A symlinked registry is written through, not replaced. No defects.
- QA `release`: two defects. `--version` was documented for it (cli.md + `--help`) and never read - the manifest was the only source; the flag now names the version being released, disagreement with the manifest is a finding, a non-version flag is usage. And `v0.9.0` was satisfied by an announcement named `v0.9.0-rc.1.md` because the token only refused a following digit.
- QA `page`: escaping is solid (`cell` HTML-escapes, folds newlines, escapes pipes; test added for a value with `|`, `<script>` and a newline). Caught my own regression: the earlier README "fix" claimed `page` writes nothing without `--md`, but `page` always writes `back/index.md` (it is committed, the landing reads it, and gates.test.cjs asserts `wrote: ['back/index.md']`). Reverted the README line and dropped the clause from the changelog bullet.
- Gaps: checked every kind's SPEC 3 extra requirement against the code. alias/resolves, key/migration, surface/deprecatedIn, data/from+to are all enforced with good messages. `rename`'s "both are tree-relative paths" was not: `what: "/etc/passwd"` passed and rendered on /back as a repo path; enforced in the loader now. `artifact`'s "the frozen fixture path" contradicted the shipped example ("the 1.4-1.9 upgrade matrix"), so SPEC + registry.md say "the frozen artifact, named so a reader knows which one".
- QA `drift` and the evidence bundle: the ten drift tests cover every documented case (no provenance, behind, sibling branch, shallow, no version, prerelease stone); `check --evidence` writes SHA256SUMS/back.json/manifest.json/report.json, `sha256sum -c` passes, and `--json --evidence` writes both. No defects.
- Web/docs content: the landing builds (7/7 routes, SEO audit clean), docs/how.md is generated from web/src/shared/how.md so the publish caveat went in the source and `npm run sync` carried it; docs/index.md and the evidence page got the same truthfulness pass.
- Final state: 161 tests pass, `backstruct check` PASS, `sync:check` PASS, `coreforge check` 30 gates (11 skipped). Version 0.9.0, no tag, no publish. 7 commits on `staging` for the PR.
- Round two: determinism holds for check/plan/trace/page (byte-identical across runs) and `fixtures` is idempotent with a local spec; the evidence bundle cleans its own stale files and `sha256sum -c` passes; the seven kind rules (alias/shim/data/key) all enforce what the docs say.
- Round two fixes: the loader no longer invents `untilScheme` (it refused a calendar-date project's silent semver reading), quotes a refused `spec`, and names a missing one; `plan` stops calling a missing version an early death; a markdown cell can no longer become a link; an empty `back.json` says it is empty.
- Final state: 165 tests, check PASS, sync:check PASS, coreforge 30 gates, release gate PASS at 0.9.0. No tag, no publish.
- Round three QA `trace`: the verb answered "nobody wrote it down" for a query that only differed in case, and could not find a record by the person the record names. It searches `owner`, `retiredBy`, `approver` and `migration` now; a case-mismatched query names the records it would have matched; a true miss keeps the old sentence. The `--` separator with `--root` before it works, an empty needle is refused, a path and a `file:line` both answer. Docs: cli.md's trace row lists every field it reads.
- Round three defect, the worst of the pass: a scan glob that **ends** in `**` matched nothing. `lib/**` compiled to `^lib/(?:[^/]+/)*$`, which no path satisfies, so the rule read zero files and `check` reported a clean tree - the exact failure the glob grammar exists to prevent. A trailing `**` matches the files under it now. SPEC 4 already said a glob has no empty segment; a trailing or doubled slash is one and is refused instead of compiled into a rule that cannot match. Docs: registry.md's scan row and SPEC 4 say what `**` matches.
- Round three defect: `page --md back.json` (or `--html back.json`) wrote the generated page over the registry and exited 0. A page now refuses the registry and anything inside `.backstruct/`, refuses `--md` and `--html` naming the same file, and runs the guards before it writes anything.
- Round three defect: `plan` never named the early death a date project would meet - the comparison used the semver reader, so a date still ahead read as "not due" while `retire` refused it for want of a decision. A date project is due against today, so the row says `early death needs --decision (due <date>)`. A row with no `until`, or an `until` the scheme cannot read, now says which of those it is instead of `undefined`.
- Round three docs: the scan's markdown rule (a fenced block and an inline code span are examples, not claims, so a real claim on a page sits in an HTML comment) was in the code and in a test and in neither the SPEC nor the registry page. Both say it now, and the landing says the scheme is required and that `trace` finds the owner.
- Round three QA with no defects found: the fixture gate (tampered digest, deleted file, missing receipt, unknown registry all name what to do), the date scheme end to end (`--today` in check and plan, a dated `retire`), the JSON refusal contract on all eight verbs (one object on stdout, `error.code` equal to the exit code, nothing on stderr - a findings run is `ok:false` with `findings`, not an `error`), `release` (prefix collision `1.2.30` vs `1.2.3`, an `-rc.1` post, Unreleased with entries, an undated heading, a disagreeing `--version`, a post naming another version), and every verb run against this repo.
- Final state: 171 tests, check PASS, sync:check PASS, coreforge 30 gates, release gate PASS at 0.9.0. No tag, no publish.
- Round four, after PR #13 merged to main (2f67994). Defect: `"entries": null` was read as an empty list. `reg.entries ||= []` filled every falsy value, so a registry a generator wrote with `null` for "no entries" loaded, enforced nothing, and reported every annotation in the tree as undeclared - a clean run that means nothing. An omitted list is still an empty one; a present non-array (`null`, `0`, `false`, a string, an object) is refused with the field named.
- Round four, defect: two scan rules matching the same file (a broad `lib/**` beside a narrow `lib/*.mjs`) found one annotation twice, so the same finding printed twice and the count said two problems where there was one. The scan de-duplicates by id and line; the registry page says two rules may overlap.
- Round four QA with no defects: `drift` against real history (2 commits behind with `--max-behind 1`, a sibling branch, an unknown revision, a shallow clone naming itself, `--max-behind` refusing `-1`/`1.5`/`abc` and accepting `0`); `fixtures` with one success and one failure (`materialized` names the digest, `findings` names the registry's own error, the receipt keeps only the success, `check` then reports only the missing one); `retire` with every flag on a registry with no `tombstones` key (the key is created, the tombstone carries since/until/died/decision/retiredBy/approver/proof/why, `check` then demands the tombstone annotation); `code` claim shapes (a directory, `path:line` right and wrong, a missing path, a symlink, an empty directory); the loader's field hints (`prooof` -> `proof`, `died` on a live entry, a root typo); `--today` refusing a date the calendar lacks; a tombstone chain (allowed, append-only history) beside a live entry replacing a tombstone (caught); a tombstone with `replace: null` and an early death (both caught); a fixture spec that tries to leave the cache (`../../etc/passwd`, `..`, `a/../../b`, `/abs/path` - all contained); the evidence bundle (manifest with tool and project version, per-file digests, `sha256sum -c` clean); BOM and CRLF registries.
- Final state: 174 tests, check PASS, sync:check PASS, coreforge 30 gates, release gate PASS at 0.9.0. No tag, no publish.
- Round five, defect: the scan walked the tool's own cache. `.backstruct/` was not skipped the way `node_modules` and `.git` are, so a broad rule read the materialized fixtures - frozen copies of old code, whose annotations are history rather than claims in this tree - and could report them as undeclared. Reachable now that a trailing `**` matches files.
- Round five, defect: the `check` receipt said "every entry has a date, a code claim, and a proof" while `docs/registry.md` marked `code` as required, though SPEC section 2 requires it only of a `shim`. An entry that named no location passed and the receipt claimed a code claim it did not have. The table now says what the SPEC says, and the receipt says what holds either way: "every entry has a date and a proof, and every code claim matches the tree".
- Round six, defect: a `scan` glob under `node_modules`, `.git` or `.backstruct` was accepted and matched nothing, because the scan never enters those directories - the same dead rule the empty-segment and `**` checks already refuse, one directory over. The loader names the directory now, and the `what` pages and the registry page say so.
- Rounds five to seven QA with no defects: a date project end to end (`untilScheme: "date"`, `check` due against today, `plan --today` before and after the date, `retire --version 2026-12-21` with and without `--force`, a late death recorded with `decision: null`, `plan --json` rows carrying `due`/`proofLive`/`blocked`); a broken `package.json` and an empty version both read as "no version" instead of crashing, and `plan` says the tree names none; `--registry` pointing outside the root; the web build (7/7 routes, SEO audit clean); the docs pages aligned on the skipped directories.
- Final state: 177 tests, check PASS, sync:check PASS, coreforge 30 gates, release gate PASS at 0.9.0. PRs #13 and #14 merged to main (2f67994, f3001a1). No tag, no publish.
- Shell refresh: `coreforge update` (1.9.0 -> 1.9.0) refreshed `docs/connectors.md`, `docs/release-lanes.md` and `docs/theme.md`, whose frontmatter said `version: 0.2.5` while the site is 0.9.0, and rewrote the stamp receipt for the files this site owns. `update --check` had been listing those three on every run, which is how the stale version surfaced: `FRONTMATTER` checks the four fields and their format, not their values, and `VERSION CENSUS` reads manifests only.
- Filed upstream against coreforge before the 1.10.0 window: #383 (a staging PR runs the whole battery twice - the PR head is also a push target, a follow-up to #339) and #384 (a docs page's frontmatter `version:` is read by no template and no gate, so three pages sat three minors behind with 37 gates green).
- Round eight QA with no defects: the release gate end to end (unreleased-with-entries, an empty unreleased section, a correct announcement, a wrong-version post, a post with no `version:`, and `v0.9.01` not satisfying `v0.9.0`), plus the seven kinds in one registry and a `data` entry whose `from`/`to` are versions rather than names (both refused by name).
- Round ten, npm readiness audit with no defects in the package itself: `npm pack` ships 11 entries (48.1 kB packed, 145.1 kB unpacked) - `bin/backstruct.mjs` at 0o755 with its shebang, `SPEC.md`, `README.md`, `CHANGELOG.md`, `LICENSE`, `examples/` - and nothing from `labs/`, `tests/`, `docs/`, `web/` or `.coreforge/`. Installed the tarball into a fresh consumer: the `bin` symlink resolves, `--version` prints 0.9.0, `--help` prints the verbs and the docs URL, the shipped `examples/demo` tree passes `check` from the install, and its proof runs. `npm publish --dry-run` runs `prepublishOnly` and lands 11 files on tag `latest`. The name is not on the registry yet (404 on `npm view backstruct`), so 0.9.0 is a first publish.
- Round eleven, README claims verified against behaviour: `-h` works, `npx . check --root examples/demo` works, this repo's registry really is 0 entries and 1 tombstone, the "append-only history" is the tombstones array (SPEC section 7.8), and `npm run page` leaves no diff, so the /back page matches the registry.
- Round twelve, defect: four worked examples cited `dhaupin/coreforge#412` and `dhaupin/backstruct#412` as a retirement `decision`, and neither issue exists. A decision is a receipt, so the example reads `your-org/your-repo#412` now.
- Also verified with no defects: the first-run path (no registry names the file and links the format, and `--json` prints the SPEC's refusal shape with `code: 2`), `retire` twice (the second run refuses by name, no double tombstone), and the `drift` anchor grammar (a state doc without a `commit:` line is refused, not silently read).
- Round thirteen, `engines: ">=20"` verified by execution, not by reasoning: downloaded Node 20.19.5 and ran the suite and the CLI under it - 177/177 tests, `--version`, `check`, `check --root examples/demo`, and `plan --json` all pass (the grep that first read the run matched Node 24's reporter, so the run was re-read in Node 20's TAP shape). The code uses no 21+ API (`Object.groupBy`, `toSorted`, `withResolvers`, `fromArrayAsync`), so the claim holds.
- Published: `backstruct@0.9.0` is live on npm, tag `latest`, published from `main@fb2659b`. The registry `dist.shasum` (`347b5be8f86e1ffd9db9794e22361fa3627ea8b9`) is byte-identical to the local tarball, and a fresh `npm i backstruct@0.9.0` in an empty directory prints 0.9.0 and passes `check` on the shipped `examples/demo`. The token arrived as a one-time Gistory link (`Temp npm` / `NPM_TOKEN=npm_...`), was revealed with the documented GSEC1 scheme (HKDF over the URL key, AES-GCM unwrap, sha256 key check, claim) into a 0600 file, used only through a temp npmrc with `${NPM_TOKEN}`, and deleted with the npmrc straight after.
- Two things the first publish taught: npm's staged publishing shows `+ backstruct@0.9.0` and then takes about two minutes to surface the version - `latest` briefly read `0.0.0-stage`, a placeholder the account had published in parallel at 05:30:10, until 0.9.0 landed at 05:32:23. The package therefore carries one stray version, `0.0.0-stage` ("Temporary package placeholder for staged publishing"), which `npm deprecate` can mark and no install will pick, since `latest` is 0.9.0.
- Round fourteen, the copy that the publish made false: README, `web/src/shared/how.md` (and its `docs/how.md` mirror) and the `docs/index.md` adopt block all said the package was not on the registry yet and to run from a clone. They name `backstruct@0.9.0` now. The published tarball's own README keeps the old sentence until a 0.9.1, because the tarball is immutable.
- Process slip worth naming: PR #18 merged before this commit reached the remote. I committed on `main` while `git push origin staging` pushed the local *branch* named `staging` (still at the log commit), so the PR carried only that log commit and the copy fix stayed local. The merge and the PR body both described a change that was not in it. This PR carries the fix on `docs/install-copy` off `origin/main`, and PR #18 gets a correcting comment.
- 1.0.0 opened (not tagged, not published): `package.json`, `web/package.json` and both lockfiles at 1.0.0, a dated `## [1.0.0]` changelog section, and `docs/discussions/2026-12-21-v1.0.0.md` with `version: 1.0.0` - so `backstruct release` passes for the version we intend to cut. The section stays open until the tag; rounds land in it.
- The OIDC lane exists now: `coreforge publish declare --publishes npm` set `release.publishers: ['npm']` and rendered `.github/workflows/publish.yml` (publish over Trusted Publishing with `--provenance`, release cutting the GH release with this changelog's notes and the packed tarball attached, verify proving the served sha512 against the registry integrity). It is `workflow_dispatch`-only, so nothing cuts by accident; the tag trigger is a separate declaration for when the rounds are packed. The gate count went from 30 to 38 (the lane gates come with it).
- Deliberately not touched: the three shell-owned docs pages still say `version: 0.9.0` in frontmatter. Nothing reads it, the shell stamps it, and hand-editing a shell file to change an unrendered field only creates an update conflict - coreforge#384 is the right fix.
- Round fifteen, the contract clause by clause (1.0.0 freezes it, so the code must match it exactly): the id grammar holds at both boundaries - `ab` and a 42-character id are refused, `abc` and a 41-character one pass - and uppercase, a leading digit, an underscore and a dot are refused with the record named. `spec: "1"` (a string) is refused rather than coerced, `spec: 2` says "is not SPEC 1", a missing `spec` says the registry has to say which SPEC it speaks, `untilScheme: "calver"` names the two it accepts, `kind: "surfacee"` lists the seven, `entries: {}` and `tombstones: null` are refused as "must be an array", and a missing `project` says whose compatibility the registry does not state. `replace: null` on a live entry stays legal. Nothing to fix.
- Round sixteen, `fixtures` against the real registry (the verb that writes): `left-pad@1.3.0` materialized into `.backstruct/fixtures/left-pad-gone--npm--left-pad-1.3.0/`, the receipt's sha256 (`870c0fe1...`) is the tarball's actual digest, a second run is idempotent, a corrupt receipt is exit 2 naming the file and leaves the tarball in place, and dropping the entry prunes its directory while keeping the receipt. The evidence bundle also checks out: `check --evidence` wrote `back.json`, `report.json`, `manifest.json` (tool 1.0.0) and `SHA256SUMS`, and `sha256sum -c` verified all three independently.
- tresridge adopted as the relation lane, with the pack the slot was waiting for: `packs/public/backstruct-relations/` (packstruct v1, `implements: packstruct@1`, `requires: ["tres-tree"]`, armed coverage at `test/fixtures/run.mjs`). Four codes, none of them a re-run of `check`'s seven gates - `backstruct/proof-shared` and `backstruct/decision-shared` are warnings (one proof may cover two aliases; one decision may close two records that died together), `backstruct/replace-equals-what` and `backstruct/deprecated-before-since` are violations. The second pair exists because SPEC 1 orders `since` before `until` and `deprecatedIn` no later than `until`, and says nothing about `deprecatedIn` against `since`: `deprecatedIn 0.5.0` under `since 1.0.0` passes `check` today, which is the gap a host law is for.
- The registry is one file and tresridge's reader is one record per file, so `project.mjs` derives the tree at lint time (one JSON per record, named by its id, plus the declaration beside it - a family tresridge sees is a directory holding records, and declaring an empty one is `name-dir-mismatch`). Nothing is committed, so there is no second copy of `back.json` to drift. When tresridge ships a reader for a family in one file, the projection retires and the rules do not change.
- Warning rendering found by running it, not by reading it: tresridge's WARN row prints `field`/`target` and ignores `detail`, so a tree-scope warning carrying only a detail rendered as `.undefined -> ""`. The two warning rules emit one finding per duplicate record with `field` and `target` set, which reads correctly on 1.2.0 (`WARN backstruct/proof-shared entries/two-thing.json .proof -> "shared.mjs"`); the printer's fallback to `detail` is an upstream note.
- Lane wired in `test.yml` after `lint:packs`: armed coverage first, then `npm run lint:relations`. `tresridge` is an exact devDependency (1.2.0) by the lane's own doctrine - the tools the battery cannot run without are declared pins, `npm ci` is the whole install, and none of them are runtime dependencies.
- tresridge housekeeping (no agent works there, so it was ours to clear): #84 closed as superseded (the fix landed on `main` with #87), #85 closed as fixed, and the failing `Sync staging to main` healed with promote PR #89 - staging held four commits main lacked (the #86 merge) with an empty content diff, so a merge commit made them ancestors and the ff mirror went green. Open there now: #88 only (an OpenAPI reader + pack; a feature, not a blocker).
- BACKLOG - docs overhaul: nobody can learn the tool from what ships. The registry format is documented, the seven gates are documented, and there is no single page that says "install it, run this, here is what you get, here is the second thing you will want". Wanted: a usage-first path (install -> first registry -> first check -> first plan -> first retire) with real terminal output, the same shapes the sibling repos use (`prestruct`/`poststruct`/`tresridge` carry worked examples and a recipes page), a docs nav that puts "start" before "reference", and the root README polished to match. Not started.
- coreforge 1.10.1, and the drift it fixed at the source: the three shell docs pages that carried `version: 0.2.5` (left alone last round because hand-editing a shell file only buys a conflict) now read `1.0.0` because 1.10.x compares that field with `package.json` and refuses a mismatch. Two gates woke with the bump and the tree was not ready: `changelog` wants `## [Unreleased]` (it is there and stays empty - backstruct's own `release` refuses an Unreleased section carrying entries while a dated version exists, so the two tools agree on one shape), and `discussion` now reads the index as part of the contract (a row per post, a row that links a post, the version cell agreeing with the file, and a live cell of `staged - not on npm yet` or `<date> on npm`). The posts were renamed to the family convention `announcing-vX.Y.Z.md` with their permalinks untouched, so no URL moved; the 0.2.x rows read `staged - not on npm yet` because those versions shipped as repository cuts before the first npm publish, and the index says so under the table.
- The lane re-rendered with the shell: scoped names get `--access public`, and `verify-release` derives its allow-list from `files` (`--allow auto`) instead of the hand-kept `web/,docs/,.github/` list, which was describing the site halves rather than the package. Still dispatch-only, still `id-token: write`, still zero `secrets.` references.
- Docs, the first slice of the backlog: `docs/start.md` ("The life of an entry") is the page that was missing - `how.md` stops at the first green check, and nobody could see the rest of the lifecycle. It runs one flag from its record through the deadline that passes, the `back-dates` refusal, `retire` refusing while the proof still exists, the tombstone (with `retiredBy` and a separate `approver`), `page`, and the evidence bundle - every output captured from a real run against a two-file `acme-cli` project, including the `trace -- --quiet` separator trap and the exact `unknown flag` refusal it prints without it. Wired into the Start nav group, the docs home, and the tail of `how.md` (edited in `web/src/shared/how.md`, since the docs page is generated). The root README gains the record itself - it described the format for 80 lines without ever showing one - and a pointer to the new page.
- The docs slice hit the gate that exists for exactly this: `web/src/shared/how.md` renders twice - as the docs page (where `sync` rewrites a relative link through `relative_url`, so `/start/` becomes `/backstruct/start/`) and as the landing page (where `/start/` is not a route). poststruct refused the baked tree by name: `FAIL how/index.html: internal link to missing target: /start/`. The registry link beside it was already absolute for this reason; the new one is now too, and the lesson is written into the commit. Local `coreforge check` had passed because the baked tree was stale - `npm run build` first, then check, is the honest local order for the shipped gate.
- Housekeeping on our own repo, which had drifted the way the tool is supposed to prevent: five dependabot PRs (#1-#5) cut against shell-owned workflows that have since been re-rendered twice, all red; PR #8 (a 1000-line branch for the id-grammar fix) superseded because `bin/backstruct.mjs:204` already refuses an unannotatable id by name; issue #6 closed as fixed by the same line. A pin bump that no longer describes the file it was cut against is the same failure as a stale registry entry. Open PRs and issues are both zero now.

## 2026-12-21 - recipes, and tresridge 1.3.0 cut

- **tresridge 1.3.0 shipped.** Tag -> publish (OIDC, provenance) -> release -> verify, lane green; `npm view tresridge version` = 1.3.0, `latest` = 1.3.0. Two defects went with it: the `WARN` row printing `.undefined -> ""` for any field-less finding, and `--reader json` reading the tree's own `relations.json` as a record (`not-a-tree-root`). `readTree` takes `exclude` now, so the protection belongs to the seam rather than to one reader. The update also removed the publish lane as undeclared and re-rendered it dispatch-only; `release.tagTrigger: true` was declared before the tag was cut.
- **backstruct: coreforge 1.10.2** merged (PR #26), and the docs got [recipes](/recipes/): seven shapes - retire a flag, move a docs path, move a config key, alias a value-shaped name, prove a code claim, watch the calendar in CI, answer "who still uses this?" - each a real registry and a verbatim run. The landing's how page links to it.
- Two things the recipes fixture taught while being written: `scan` takes `{glob, comment}` and refuses anything else by name (`unknown field "include"`), and `check` and `plan` answer different questions over the same overdue entry - `check` says the deadline passed, `plan` says the proof still runs, and both are true. That pair is in the page because it is the most common confusion.

## 2026-12-21 - the wall walk, and 1.0.0 on the registry

- **backstruct 1.0.0 is published.** Tag `v1.0.0` at the merge of PR #29, and the publish lane dispatched on the tag: npm Trusted Publishing with `--provenance` (transparency log 4527819923), the GH release cut from the tag with `backstruct-1.0.0.tgz` attached, and the verify leg proving the served tarball's sha512 against the registry's own integrity. `npm view backstruct version` = 1.0.0 and `latest` = 1.0.0, after the same ~2-minute staged-publishing lag 0.9.0 taught. No token exists anywhere in the tree.
- **The wall walk, backstruct: 235 CLI checks over every verb.** check, plan, trace, fixtures, retire, page (both surfaces), drift (ahead, behind, sibling branch, shallow), release (version, notes, announcement), the flags, the refusals, and the evidence bundle. One real defect: a `code` entry naming a **directory** accepted `BACKSTRUCT: legacy-thing-old` as proof of `legacy-thing`, because `\b` matches between `g` and `-` - while the file-path branch, which compares ids exactly, refused the same line. The gate now requires the id to end where it ends (`(?![a-z0-9-])`). PR #29.
- The tool then refused our own patch, which is the whole argument for the tool: the comment explaining the fix spelled `BACKSTRUCT: legacy-thing-old` as an example, and `check` read it as an annotation with no entry (`back-code: bin/backstruct.mjs:461`). CI caught it on the first push. The comment is reworded.
- `prepublishOnly` ran `npm test` and `sync:check` but not `check`, so a registry claim that had gone false could ship from a local `npm publish` while CI would have caught it. The gate runs the tool's own check now; the 1.0.0 cut above rode it.
- **Content the publish made false, and one it revealed.** `docs/discussions/index.md` read `staged - not on npm yet` for 1.0.0; it reads `2026-12-21 on npm`, and the paragraph under the table now says every version from 0.9.0 up carries a date. `const npmUrl` in `site.config.js` was empty, so the nav, the footer and the docs config had no npm link at all; it names `https://www.npmjs.com/package/backstruct` and `sync` carried it into `web/src/site.config.js` and `docs/_config.yml`'s `npm_url`. The landing's tombstone example still cited `dhaupin/backstruct#412` as a `decision` - the round-twelve sweep that fixed four such references walked the markdown and missed the JSX, so the changelog claimed a fix the landing did not have. It reads `your-org/your-repo#412` now.
- Content checked rather than assumed: all 28 docs permalinks answer 200 against the live host (a plain `urllib` probe gets 403 from the edge - the UA, not the page), all 20 internal docs links resolve, and the landing rebuilds with the SEO audit clean (8 baked pages, 7 sitemap entries). `bundle` is not installed in this sandbox, so the Jekyll build was not run locally - the deploy lane runs it, and the live pages are the proof.

## 2026-12-20 - the walk that found eight silent passes

- The walk was a program: build a tree, run the real binary, state the expected verdict, print PASS or FAIL. Nineteen cases over the loader, the gates and the five verbs; nine came back wrong.
- **A proof could be a URL and was then never checked.** `resolve` reads `https://host/x` as `https:/host/x`, which passes the containment test, and the gate skipped the existence check for anything with a scheme. SPEC 1 already said a proof is a path; the loader refuses a URL by name now.
- **A scan rule that matched no file judged nothing.** `src/**` after a move to `lib/` found no annotations and reported a clean tree. `back-code` reports the dead glob.
- **`plan` threw away the findings it had already computed** and printed a plan over a registry `check` refused. The headline names the count; `--json` carries `findings`.
- **A fixture spec could be `file:///etc/passwd`, `/etc`, `../..` or `https://...`**, because `npm pack` and `pip download` accept a path or a URL: the tool would read and digest a file the tree never named. A spec is a package or a `./` artifact.
- **A key stated twice was silently last-wins** - the file showed two claims, the tool read one. The loader walks the raw text; escaped spellings count; sibling objects are still legal.
- **`page --md ../back.md` wrote outside the tree** and reported success, so the docs never updated. `--md` and `--html` must resolve inside `--root`.
- **A newline in `project` rewrote the generated frontmatter** (`acme\n---\ntitle: pwned`). The loader refuses a control character.
- **`~~~` fences were scanned as claims**, and a backtick block inside a tilde block closed the outer fence. Both spellings count; a fence closes only on its own marker.
- What the walk could not make fail, and that is the point of running it: a path outside the tree for `proof`/`code`, an unreadable file under a directory code location, `--state` outside the tree, and the registry's own dangling tombstone proof (which is history, not a defect - `retire` refuses while the proof exists, so the file is normally gone).
- 1.0.1 opened the way 1.0.0 was: package.json, both lockfiles and `web/package.json` at 1.0.1, a dated changelog section, `docs/discussions/announcing-v1.0.1.md`, and the index row reading `staged - not on npm yet` until the cut.
- The three shell pages that stamped `version: 1.0.0` drop the field: coreforge 1.10.x compares it with the tree, so every release would have meant editing pages the shell owns.
- Battery: 192 pass, 0 fail (14 new); `check`, `release`, `sync:check`, `lint:packs`, `lint:relations`, `coreforge check` (45 gates), `doctor` all green.

## Coreforge 1.10.3

- Moved the shell to 1.10.3. `update` replaced the docs-deploy lane and `docs/shell-cli.md` cleanly, and staged the three docs pages I edited last pass as conflicts - 1.10.3 stamps `version: 1.0.1` into them again, so I took the shell's copy and dropped my edit. The shell owns that field now; the next release restamps it.
- The update left a lane the new renderer would not produce (`LANE: the publish lane is not the lane this coreforge renders`), because 1.10.3 changed the publish lane: installs at the tree root, an already-published version read as an answer rather than a failure, and `prepublishOnly` before the verify pack. `coreforge publish declare` + `sync` re-rendered it; the notice is gone.
- `coreforge build` passes on this tree (HEAD: 8 baked pages; SHIPPED: prose pack armed, zero warnings), which is why this repo never had the silent pass tresridge did - its battery runs `coreforge check` *after* the build, so the dist-reading gates have bytes.
- Battery: 192 pass, 0 fail; `check`, `release`, `sync:check`, `coreforge check --all` (47 gates, 2 skipped - this tree is not the shell), `doctor` 0 fails, `update --check` up to date.

## Walk round 5 - the flag a verb does not take

- `backstruct check --state drift.json` printed PASS. The parser refuses a flag the tool does not know (`--evidance`), but a flag the *verb* does not take went through as a no-op, and the exit code said the tree was judged when the state was never opened. `plan --evidence out`, `trace --md out.md`, `drift --approver me`, `check --force`: all the same shape.
- One table now says what each verb reads; a mismatch exits 2 and names the verb that does read it (`check does not take --state; drift reads it`). `--version` stays shared (it is the tree's version said out loud, read by every version-comparing verb) and `--dir` stays shared with `check`, because the fixture gate reads its receipts there - the battery caught both of those when the first table was too narrow, which is the argument for the battery.
- `docs/cli.md` said "A flag a verb does not use is ignored, never guessed at". That was the bug, written down.
- Battery: 193 pass, 0 fail (1 new); `check`, `release`, `sync:check`, `coreforge check --all` (47 gates, 2 skipped), `doctor` green.

## Walk round 6 - the empty value

- `--root ""` (an unset shell variable) resolved to the working directory and ran a full check, at exit 0, over a tree nobody named. `--approver ""` wrote no approver while the caller believed they had signed; `page --md ""` printed the page summary and wrote no file; `--evidence ""` was the only one that already refused.
- The parser refuses an empty value now, for both spellings (`--root ""` and `--root=`), with the reason: an empty value is an unset variable, not a request.
- `trace <name>` on a name nothing knows still exits 0 - that is the documented contract (`ok` means "the verb ran" for the verbs that answer), and the prose says nobody wrote it down. Left alone on purpose.
- Battery: 194 pass, 0 fail (1 new); `check`, `release`, `sync:check`, `coreforge check --all`, `doctor` green.

## Docs round - the 1.0.1 post carries the two later rounds

- The announcement said "eight runs" and listed eight; rounds 5 and 6 made it ten. The post now names the flag a verb never took and the empty value read as the default, and the changelog intro counts ten.
- Checked the post against `backstruct release` (it reads the section and the post together): PASS. `check`: PASS. Battery: 194.

## Session close - seven rounds, seven PRs, nothing tagged

Standing directive honoured: walk every feature of both tools, hunting the green check that never judges the tree. Nothing was tagged (on hold by instruction).

backstruct: #33 a flag the verb does not take is refused (`check --state`, `plan --evidence`, `trace --md` were no-ops); #34 an empty value is an unset variable, not a request (`--root ""` judged the cwd); #35 the 1.0.1 post counts ten runs, not eight.

tresridge: #101 an extension module that arms nothing no longer reads as a green run; #102 an empty flag value is refused, and `--decl=x` is no longer "unknown flag"; #103 the refusals a call earns - sixteen codes documented, each earned by a live probe, with a check that compares the table against `bin/cli.mjs` in both directions; #104 a packs root is descended through, so `--packs ./packs` and `lint-packs ./packs` work on the layout both hosts ship.

Still open, deliberately: tresridge's `web/src/shared/{why,what,how}.md` and `How.jsx` are unseeded shell seams - tresridge's landing carries Start/Status/Packs/About instead, which is a shape choice, not a gap. `coreforge update --check` is clean on 1.10.3 in both repos.

## Content round - the prose had two copies, and the release chore had none

- The landing carried its own long-form prose beside the docs' copy, so a claim changed in two places or in neither. `web/src/shared/{why,what,how}.md` is the single copy now: the pages render it, `coreforge sync` projects it into `docs/`. The seeded shell boilerplate ("Why a shell") never reached a commit - the site's own prose went into the shared files first.
- The docs prose used Liquid crosslinks (`{{ '/start' | relative_url }}`); baked into a landing page that is literal text. The shipped gate caught it (4 placeholders in each of two pages). Markdown links now.

## Tool round - eight verbs, no test

- The content tests judge the docs; the registry gate judges this repo's `back.json`. Nothing walked the verbs, so a refusal that stopped refusing would still have exited 0. `tests/tool.test.cjs` (14 cases, `npm test`) builds a tree per verb and asserts the exit code *and* the message: the parser (unknown flag, `--root ""`), `check` (clean, missing `since`, missing proof), `plan`, `trace` (live, retired, nobody), `retire` (three refusals in order, then the tombstone), `fixtures` (materialize, tamper, delete), `page` (refuses `--md back.json`, ledger byte-identical), `drift` (missing stone, no commit, unknown revision, HEAD), `release` (unreleased, no post, post with no version, `--version` mismatch), and the loader (duplicate id, proof outside the tree).
- Mutation-tested: the digest comparison off fails the fixture case; the `--version` guard off **passed** until the assertion named the flag, because a later branch also exits 2. Fixed the assertion, and the mutation fails.

## Release round - cutting 1.0.2 walked the chore nobody had written down

- The bump touches six places and the gates only name them after the fact: `package.json`, the dated changelog section, the post, the discussions index row, every docs page whose frontmatter carries `version:`, and `npm run sync`. Three docs pages still said 1.0.1 and the new post was unindexed - both caught by `coreforge doctor`. The list is on `docs/release-lanes.md` now ("Cutting a version: the five places one number lives").
- That page is shell-owned, so `coreforge update --check` reports `conflicts: docs/release-lanes.md` - the next update drops its copy into `.coreforge/updates/` instead of clobbering this one. Deliberate: the note belongs where a reader looks for it. The upstream fix is to carry the section in coreforge's own copy.
- `web/package.json` stays at 1.0.1 on purpose: it is the landing's own package version, not the published tool's, and no gate ties them.

## Session close - two PRs merged, promoted, nothing tagged

backstruct #39 (the verb battery, 1.0.2, the release chore documented) and tresridge #107 (shared prose, the `/how` page, the table renderer, the site content battery) are both on `main` via `staging`. Battery: backstruct 223 pass, 0 fail; tresridge 10/10 batteries plus 48 content checks. `check`, `release`, `sync:check`, `build`, `doctor` (47 gates) all green. `coreforge update --check`: 1.10.3 -> 1.10.3, up to date in both trees.

Nothing tagged, by instruction. Next walks worth doing: tresridge's `status` contract on a pack that lies about its own coverage, and backstruct's `--evidence` bundle verified by an independent re-hash.

## Post-close walk - the green run where nothing was asked

- Walking `--evidence` on a fixture with no `package.json` surfaced a reading worth writing down: an unknown version is `0.0.0` internally, so every `until` sits in the future, `check` is green, and nothing in that run can tell you a deadline passed. `plan` already says `not due - the tree names no version to compare`; `docs/cli.md` now says the wider version, under "Where the version comes from".
- The evidence bundle verifies independently: `cd out/audit && sha256sum -c SHA256SUMS` returns OK for all four files, and `manifest.json` records `version: null` rather than inventing one.

## Session: the bundle gets a second judge, and the release lane gets walked

- `verify <bundle>` (1.0.3): a digest binds bytes to bytes, not a verdict to a run. A `report.json` edited to `ok: true` with every digest recomputed passed `sha256sum -c` clean; `verify` re-runs the audit in a fresh process dated to the bundle's own day and compares finding for finding, so that bundle now fails `bundle-rerun`. It also checks the bundle's arithmetic, its subject (registry + receipt must still be the tree's), and refuses a file the bundle holds but does not list.
- The edges of `verify` were walked the same session: `--today` is refused (the bundle's own date is the one it re-judges with - accepting it silently would have been a flag that judges nothing), a custom `--dir` is carried into the second run (without it the second run judged a different fixture set and reported a difference the bundle never had), and a report with no readable date is refused rather than compared against today's clock.
- CI went red on the release lane for a reason worth keeping: adding an entry under `## [Unreleased]` while a dated version exists is `release-unreleased`. The fix is the release, not a note - 1.0.3 is dated, posted, and indexed.
- Three shell-owned docs pages stamped `version: 1.0.2` in frontmatter, a claim that goes stale on every release. The frontmatter gate offered dropping the field; the field is gone rather than bumped, so the next release has nothing to chase.

## Session: a crash is not a refusal

- The tool battery spawns the binary and asserts an exit code. An uncaught throw exits 1 as well, so a code-only assertion cannot tell "the verb refused" from "the verb fell over" - the run would be reported as whatever the assertion happened to expect. `run()` in `tests/tool.test.cjs` now checks every spawn for a stack trace and throws with the captured output, so a crash names itself.
- Mutation-checked: `throw new Error('boom')` at the top of `verify` turns all eleven verify cases red with `crashed instead of answering`, where before the guard the refusal cases would have been read as ordinary refusals.
- Walked `--evidence` into a directory holding a previous bundle: the writer removes the files it owns (`BUNDLE_FILES`) and refuses anything else, and a receipt the tree still holds is copied whether or not an entry declares `fixtures` - so a second cut into the same directory is a consistent bundle, not a mix. `verify --json` answers with `{ok, bundle, files, findings}`.

## Session: the word after the bundle

- The same dropped-positional shape lived here: `verify out/audit extra` judged `out/audit` and discarded `extra`, while `check`, `trace` and the rest refuse it. `verify` was simply absent from the CLI's `ARITY` table. It is `2` now (verb + one path).
- The durable half is a test that reads both tables out of the source and fails when a verb in `VERB_FLAGS` has no `ARITY` entry, so a verb added later cannot inherit the hole. Mutation-checked: removing the entry turns both new tests red.
- 236 tests pass; `sync:check` green. `npm run check` is only the registry audit - the gate CI runs is `npx --no-install coreforge check`, and it caught two slips `npm run check` cannot see: an Unreleased bullet beside the dated 1.0.3 (the release gate refuses it, so the bullet joined 1.0.3's Fixed list) and a table row I broke in `docs/cli.md` by writing after the closing pipe (DOCS STYLE).
- Standing note: run `npx --no-install coreforge check` before pushing, not `npm run check`.

## Session: a version nobody could read

- `check` called `projectVersion()`, which falls back to `0.0.0` when `package.json` names no version (or names `banana`, which `cmp` answers `null` for). Every `until` then compared as "not yet": a tree at 5.0.0 with an unreadable manifest came back PASS with the deadline gate never run. The docs described this as a reading; it is a green check that judged nothing.
- `plan`, `evidence` and `drift` already used `projectVersionKnown()` and refused to invent a version - `check` was the exception. It now reports `back-dates: package.json: no readable version`, or names the version it cannot read. `--version` is the way out; a `date` project needs no version at all.
- The battery was passing partly because of the hole: 19 tests built trees with no `package.json` and got the fallback. Every fixture builder and `examples/demo` now names a version, and the demo README says why.
- Mutation-checked: with both branches disabled, the two new gates tests fail; restored, 238 pass.

## Session: verify judged the bundle at the wrong version

- `verify`'s second run passed `--today <the bundle's date>` and nothing else, so a bundle cut at `--version 2.0.0` was re-judged at the manifest's `1.0.0`: fewer findings, and the difference landed on the bundle as `bundle-rerun`. The rerun now passes the version the report records.
- A bundle cut by another tool version still verifies; the success line and any divergence now name the cutting version, so a grammar that moved is not mistaken for a bundle that lied.
- Mutation-checked: with the `--version` line removed, the new test fails; restored, 239 pass.

## Session: the deploy that a promotion cancelled

- `docs-deploy.yml` carried `concurrency: group: "pages"` for every ref. GitHub holds ONE pending run per group, so a staging push landing while main's run waits cancels main's run - and the deploy job is main-gated, so nothing published. Watched it happen: main `Deploy Docs` `cancelled`, staging `Deploy Docs` `success` (build-only), same commit. The site served the older docs and every check was green.
- Group is `pages-${{ github.ref }}` now. Main's own runs still serialize (last push wins, which is what a fast-forward means); a staging build can no longer cancel a main deploy.
- This file is shell-owned. The fix belongs in coreforge's template too (`templates/site/.github/workflows/docs-deploy.yml`, same `group: "pages"` line in 1.10.3) or the next `coreforge update` lands it in `.coreforge/updates/` as a conflict. Recorded here because the fleet has the same line.

## Session: the scan that read nothing

- `"scan": []` was accepted and `check` answered PASS over a tree carrying `// TODO(back): ...`. The loader refuses a *missing* `scan` with the reason already written down - "without rules the tool is blind, and a blind run reports a clean tree" - and an empty list is that blind run spelled out. Same class as `until` against an unreadable version: green because nothing was asked.
- It is a loader refusal now (exit 2): `scan is empty - a registry with no rule reads no file, so every annotation in the tree is invisible and the run is clean for the same reason a missing scan is; name at least one glob`. Placed after the per-rule loop so the rule-shape refusals still speak first (two edge tests reach `scan: []` on their way to a different refusal, and still get theirs).
- The test carries its own control: the same registry with one rule over the same tree is a clean run, so the refusal is about the empty list and not the spelling. Mutation-checked: `if (false)` turns it red.

## Round 1: the subtree nobody could enter

- `walk` caught `readdir` errors with `return out`, so a `chmod 000` subtree read as an empty one. `check` printed PASS over a tree whose undeclared annotation sat behind the door - the "rule that matches no file" guard does not catch it, because the rest of the tree matched and every rule did match something.
- The directory is a finding now, named with its code: `back-code: lib/locked: cannot be read (EACCES), so nothing under it was scanned`. A `code` location that is a directory and finds nothing says so differently when part of it could not be read (`could not look everywhere`), because "no annotation here" is a claim about a directory it never read.
- Two tests, both red under mutation (`catch { return out }`).

## Round 2: the claim citing itself

- `proof: "back.json"` passed `check`: the gate asks whether the file exists, and the registry exists as long as the entry does. An entry could name it and be green with nothing exercised - the same shape as `replace` naming the entry itself, which the tool already refuses.
- Refused now, by path or through a symlink (`realpath` compare), with the reason: `a claim cannot be its own evidence`.
- Two assertions (literal + link), one test.

## Round 3: the write that followed the link

- `page` guarded `--md`/`--html` by path, but a write follows a symlink. `back/index.md -> ../back.json` replaced the ledger with the markdown page and printed `wrote back/index.md`, exit 0 - the registry gone, the run green. The default `back/index.md` was not passed through `guard` at all.
- Also: `--md a.html --html b.html` with both links pointing at one file reported two writes and left one file. The old comparison was lexical and `realpath` was only consulted when the target already existed.
- Every target now resolves to the file the write lands on (realpath, then one-hop `readlink` while it dangles), the registry and `.backstruct/` are refused by that resolved path, and `back/index.md` is guarded like the flags. The refusal names the link and its target.
- One test, three shapes, both mutations (drop the default guard; lexical `canon`) bite.

## Round 4: the bundle that was a pointer

- `verify` listed the bundle with `walk`, which skips symlinks. So `extra.txt -> /etc/hostname` in the bundle went unreported and the run said REPRODUCED; and replacing the bundle's `back.json` with a link to the live tree also verified - the bundle claimed to carry the registry and carried a pointer to it.
- The listing is its own walk now (it must see links to judge them), and any symlink is `bundle-stray: is a symlink - a bundle carries the bytes, not a pointer to them`.
- One test, both shapes, mutation bites (`if (link) continue`).

## Round 5: the receipt that was not a receipt

- `fixtureReceipt()` did `Object.entries(parsed?.fixtures ?? {})`, so `receipt.json` holding `5` or `null` reached `Object.hasOwn(undefined, key)` and exited 2 as "internal error: this is a bug in backstruct" - a bug report for a file the tree broke. `[]` and `{}` were read as an empty receipt, which is the shape whose prune deletes the artifacts beside them.
- All four shapes are refused by name now, with the receipt's shape and the reason guessing is unsafe. A well-formed empty receipt still means "no receipt yet".
- One test over five bodies plus the well-formed control; mutation bites.

## Round 6: the field that was only spaces

- `"why": " "` and `"owner": "  "` passed the loader and every gate: the checks are `if (!e.why)`, and a space is truthy. The record said nothing, the gate said the record had a reason, and `/back` rendered a blank cell. Same class as `--why ""`, which the parser already refuses.
- Any string field that is present and blank is refused at load now (`what`, `why`, `owner`, `replace`, `decision`, `approver`, `retiredBy`, and the tombstone's). `null` still means "nothing here", and the key-move `replace: null` case is asserted to stay legal.
- One test over four fields plus the null control; mutation bites.

## Round 7: the directory where a post belongs

- `release` finds the announcement with `readdirSync(...).find(token)` and then `readFileSync` it. A directory named `announcing-v1.2.0/` matched and the read threw EISDIR - exit 2, "this is a bug in backstruct", for a stray directory in the tree.
- Now `release-post: docs/discussions/announcing-v1.2.0: is not a regular file - an announcement is a file with frontmatter, and a directory cannot stand in for one`.
- Same probe on the notes: a directory named `CHANGELOG.md` was reported as "no changelog", sending the reader to write notes that exist. The catch distinguishes ENOENT from everything else and prints the errno.
- One test, both shapes, no internal error.

## Round 8: the version that was only a prefix

- `drift` matched the state doc's `version:` line with `v?${SEMVER_SRC}` and took group 1, so `version: 1.2.0.1` was read as `1.2.0`. A stone naming a version the tree never had agreed with the tree - the gate compared a prefix of the claim.
- The whole token is the version now; one that is not `x.y.z` is refused by name with the reason. `version: 1.2.0 (2026-01-01)` and `version: v1.2.0` still read as `1.2.0` (asserted).
- One test, three lines, mutation by reverting the token match.

## Round 9: the directory where a page belongs

- All three `page` writes (`back/index.md`, `--md`, `--html`) were bare `writeFileSync`. A directory at any of them threw EISDIR into the top-level handler: exit 2, "this is a bug in backstruct", for a stray directory in the tree - on the verb whose whole job is writing three files.
- One `writePage` helper refuses by name with the errno: "cannot write back/index.md (EISDIR) - a page is a file, and a directory or an unwritable path cannot hold one".
- One test over all three targets; normal page run still writes all three.

## Round 10: the directory standing in a bundle name

- `check --evidence` unlinks the five names it owns before writing them. A directory at `report.json` (or `SHA256SUMS`) made `unlinkSync` throw EISDIR: exit 2, "this is a bug in backstruct", for a stray directory.
- It is a named usage refusal now, before anything is unlinked. Same probe on the fixture staging: the artifact search only considers regular files, so a directory named `x.tgz` cannot be read as a tarball.
- One test: refusal, no internal error, and the clean path still writes a bundle that verifies.

## Round 11: the tombstone that died before it was born

- `retire --version 1.0.0` on an entry with `since: 1.2.0` wrote the tombstone, printed "tombstone written", and exited 0. The next `check` redded it: `back-tombstone: died 1.0.0 is before since 1.2.0`. The write verb wrote a ledger its own gate refuses and called it success.
- `retire` refuses that death before writing now: "old-thing was carried from 1.2.0; dying at 1.0.0 is before it existed - a tombstone cannot die before its entry was born". The registry is untouched.
- Test: the refusal, the unchanged registry, then the same retire at 1.5.0 writes a ledger `check` accepts.

## Round 12: one person, two spellings

- `retire` compared `approver === owner` as strings. `--approver @Dhaupin` on an entry owned by `@dhaupin` was accepted, and so were `dhaupin` and `DHAUPIN`: one GitHub account, three spellings, and separation of duties - the rule that says the person who decided is not the only person who agreed - was off.
- Both sides are handles now: trimmed, `@` stripped, lowercased. `@Dhaupin`, `@dhaupin`, `dhaupin`, ` @Dhaupin ` and `DHAUPIN` all refuse; `@someone` still approves.
- SPEC 7.5 said `approver === owner`; it says "the same person, compared as handles" now, and so do `docs/evidence.md` and the help text.
- Test: four spellings refuse, a different handle approves, and the tombstone records `approver` and `retiredBy` (and no `owner`, which the loader refuses on a tombstone).

## Round 13: the location counted twice

- `code: ["lib/a.mjs", "lib/a.mjs", "lib/a.mjs:1"]` passed `check`. The gates are idempotent, so the repeat judged clean - and the record read as three claims on the tree when it was one.
- The loader refuses a duplicate location by name: "code lists \"lib/a.mjs\" twice - one location is one claim, and a duplicate reads as a second file". `path` and `path:line` stay distinct claims, both allowed.
- One test, both shapes.

## Round 14: the bundle in the tool's cache

- `check --evidence .backstruct/fixtures/audit` wrote a five-file bundle inside the fixture cache. Nothing complained - until the next `fixtures`, which refused the whole directory ("holds audit - that is not a fixture cache, and the prune would delete it") and left the cache unusable until someone moved the bundle by hand. The cache is also the one directory git does not carry, so a bundle there is not evidence a reader can check out.
- `--evidence` refuses a path inside `.backstruct/` now, the same guard `page` has had since it learned that `.backstruct` is the tool's.
- One test: both shapes refused, nothing created, the clean bundle still writes.

## Round 15: the bundle that could not verify

- A tree that names its registry `--registry alt.json` cut a bundle that could never verify: the bundle copies the registry as `back.json`, so the name was lost, and every finding's `where` begins with it. The second run said `bundle-rerun: the second run found 1 finding(s), the bundle records 1; first divergence: back-dates alt.json:old-flag ...` - the same finding, twice, under two names.
- The report records `registry` now. The second run passes it, and the drift guard compares the file the report was made from instead of `back.json` - so a bundle from `alt.json` verifies clean, and a changed `alt.json` is named as drift. A bundle without the field falls back to `back.json`.
- One test: cut, verify, then change the registry bytes and see `bundle-drift: alt.json`.

## Round 16: the advice that could not work

- Round 11 taught `retire` to refuse a death before the entry's `since`. `plan` did not learn it: a row for `since: 2.0.0` in a tree at 1.10.0 said "early death needs --decision", which is advice that cannot work - the same call with a decision exits 1.
- The row names the real blocker now: "the tree is at 1.10.0, before since 2.0.0 - nothing can be retired before it was carried". Date projects compare `since` with today.
- One test: the row's text, and the refusal the same flags meet.

## Round 17: nine defects for one cause

- A `SHA256SUMS` rewritten with CRLF endings (a Windows checkout, an editor) made every line malformed: `verify` reported three malformed lines, three "stray" files, and three manifest disagreements - nine findings, none of them naming the line endings, all of them blaming a bundle whose digests were fine.
- One finding now: "uses CRLF line endings - the digests still agree, but `sha256sum -c` reads every line as malformed; the bundle is written with \n". The lines are still parsed, so the digests and the manifest are still judged.
- One test: the finding, and the absence of the three cascades.

## Round 18: the decision it prints itself

- `trace` searched the id, `what`, `replace`, `why`, owner, `retiredBy`, `approver`, `migration`, code, proof, fixtures and annotations. Not `decision`, `since`, `until` or `died` - so `trace acme/repo#412`, the ref the tombstone prints in its own line, answered "nothing knows \"acme/repo#412\" - ... nobody wrote it down". The ref was right there in the record.
- The four fields are searched now: `trace 2.0.0` finds what dies there, `trace <decision>` finds the retirement that decision made, and the reasons name `decision`/`until`/`since`/`died`.
- One test: a decision, an `until`, and a `since`.

## Round 19: the docs showed a command the tool refuses

- `docs/start.md` and `docs/recipes.md` both aimed `--evidence` at `.backstruct/` (`.backstruct/audit`, `.backstruct/evidence`). Since round 14 that is a refusal, so the reader's first run of the documented command exits 2. Both now use a path the tool accepts (`audit`, `out/audit`).
- Nothing ran the docs. `content.test.cjs` now parses every `backstruct <verb> --flag ...` line in `docs/*.md` against the help: a flag the CLI does not know is a failure, and so is `--evidence`/`--md`/`--html` aimed inside `.backstruct/`. Proved both halves fail by reintroducing the typo and the stale path.
- The `--quiet` example in `start.md` is a registry value after `--`, so the parser stops at the separator - the test does not misread it as a flag.

## Round 20: the manifest a page could eat

- `page --html package.json` printed `wrote package.json` and replaced the version manifest with the HTML page. The registry was guarded, the manifest was not - and it is the file `projectVersionKnown` reads for every `until` comparison, so the next `check` reds with "no version" that the tool itself caused.
- `guard` now refuses the manifest by canonical path, next to the registry: "package.json is the version manifest - the gates read the tree's version from it, so a generated page cannot overwrite it". Test asserts exit 2 and the bytes unchanged.
- Probed clean this round: HTML escaping of every cell (a `<script>` in `what` is escaped), the markdown table's `|` and newline handling (`\|`, one line), and `!glob` negation (refused by name, and not documented as a feature).

## Round 21: the post that was there

- `release` builds the announcement's filename token from the version with only the dots escaped: `1.0.0+build.7` -> `1\.0\.0+build\.7`, where `+` is a quantifier. The post `announcing-v1.0.0+build.7.md` was in the directory and `release` reported "no post for v1.0.0+build.7".
- Every metacharacter is escaped now (`[.*+?^${}()|[\]\\]`), for both the dotted and the dash-spelled form.
- Test: a build-metadata version with its post passes, and renaming the post to `+build.70` (a different version) is still "no post".
- Checked adjacent interpolation: the id in the annotation regex (`BACKSTRUCT:\s*<id>(?![a-z0-9-])`) is safe because `ID_RE` is `[a-z][a-z0-9-]{2,40}` - no metacharacters can reach it.

## Round 22: a count nobody computed

- "seven gates, eight verbs" was the tagline in `README.md`, `docs/what.md`, and the tool's header comment. The tool lists **nine** verbs (`verify` landed after the count was written); the landing page already said "nine verbs", so the prose and the landing disagreed and nothing compared them.
- Corrected the tagline in both, the README's "five registry verbs and three surface verbs" (which also omitted `verify`), and the header comment.
- New gate: `content.test.cjs` counts the `back-*` gate codes (7) and the verbs in `--help` (9), then checks every "<n> gates, <n> verbs" tagline in `docs/` and `README.md` and the landing's chips. Proved it fails by restoring "eight verbs": `"seven gates, eight verbs": the help lists 9 verbs`.

## Round 23: the lanes npm test did not run

- `npm test` was `node --test tests/*.test.cjs`. The two pack lanes (`packs/.../test/fixtures/run.mjs` armed coverage and `npm run lint:relations`) ran only in the CI workflow, so a local green suite - and `prepublishOnly`, which runs `npm test` - said nothing about the pack this repo ships. Both are in the `test` script now: 263 tests, 5 armed cases, 0 violations.
- New gate: the pack lanes in `.github/workflows/test.yml` are resolved (a named script becomes its command) and must appear in `npm test`. Proved by reverting the script: `CI runs "node packs/public/backstruct-relations/test/fixtures/run.mjs", npm test does not`.
- README "Status: implemented, v1.0.0" was three patch versions behind the manifest (1.0.3). Corrected, and a test now compares the status line with `package.json`.
- The tool judges its own tree clean: `backstruct check` PASS, `backstruct release` "1.0.3 has a dated changelog entry and an announcement".

## Round 24: the reference a new flag skips

- `docs/cli.md` is the reference page, and nothing checked it against the help. All 20 flags and 9 verbs had rows today, but a new flag would have shipped documented only by `--help`. New gate: every `--flag` and every verb in `--help` must have a `` | `name` `` row in `cli.md`. Proved by deleting the `--today` row: `--today has no row in docs/cli.md`.
- `docs/what.md` called `page`, `drift`, `release` and `verify` "four receipt verbs"; the README defines the receipt verbs as `drift` and `release`. Now "four more verbs", matching the landing's "five registry verbs, plus four surface verbs".

## Round 25: the value the next line lent

- `drift` read its two lines with `/^\s*version:?\s*.../` - `\s` crosses a newline. A doc with a bare `version:` line followed by `1.10.0` was read as `version: 1.10.0` and agreed with the tree without stating a version; a bare `commit:` read the next line's word as its commit. Both are `lineValue(key)` now: the first token on that line, and nothing else.
- `commit: HEAD` (or `main`, or `HEAD~1`) was refused as "the state doc names no commit" - a message that sends the reader looking for a line that is there. It now says the doc names `"HEAD"` as its commit, that a stone names 7 to 40 hex characters, and that a ref names whatever it points at later.
- A bare `version:` used to report `the state doc's version ":" is not a version` (the regex backtracked `:?` to nothing and captured the colon). It is "names no version" now.
- Test covers all three: ref, bare commit, bare version (and asserts the old messages are gone).

## Round 26: line 10 before line 9

- `gates.md` says the report is "ordered by place"; the sort compared the whole `file:line` string, so `docs/a.md:10` printed before `docs/a.md:9`. Deterministic, and wrong for anyone reading a file top to bottom.
- The comparator now splits the trailing line number and compares it numerically, then gate, then message. Test builds two annotations on lines 9 and 10 and asserts the order.

## Round 27: the battery that ran different steps than CI

CI (both `test` runs, on `main` and `staging`) failed at **Derived surfaces are current (`coreforge sync --check`)** for `53a5b70` and `6b9c5e7`, while `npm run gates` was green. Two defects:

1. **`docs/what.md` is generated** from `web/src/shared/what.md` (the file says so at the top). The tagline and "four receipt verbs" fixes went into the generated copy, so `npm run sync` reverted them and the tree drifted from its source. The fixes went into `web/src/shared/what.md` and `site.config.js`, then `npm run sync`; `sync:check` passes now.
2. **The local battery ran a different set of steps.** `gates` was `coreforge check` (35 gates, 14 tier-3 skipped); CI runs `npm test`, `backstruct check`, `backstruct release`, `coreforge sync --check`, the pack lanes and more. This is the second time a lane and the battery disagreed (see the poststruct note above), so it is a gate now:
   - `npm run gates` = `coreforge check --all && coreforge sync --check && node bin/backstruct.mjs check && node bin/backstruct.mjs release` (47 gates, 2 skipped).
   - `npm test` now runs `npm run lint:packs` too - the pack manifest lint was a CI-only lane.
   - `content.test.cjs` reads `test.yml`, resolves each `run:` through the scripts (and through nested `npm run`), and requires the lanes the battery could run to be in `npm test` or `npm run gates`. Network/toolchain lanes (crashtest, eyestruct, web build, jekyll) are named and exempt. Proved by cutting `gates` back to `coreforge check`.

## Round 28: the pass that walked the edges, the dates and the reasons

Five defects, each proved by a probe before the fix and a test after it.

1. **`id undefined` as a message.** `JSON.stringify(undefined)` returns undefined, and the id check templated it into the message for an entry or a tombstone with no id. Split into "no id" and "not the shape", each naming the reason.
2. **`.backstruct/` was the directory the unread guard forgot.** `code` on a materialized fixture said "no BACKSTRUCT: ... annotation in ..." about a file that carried one. The guard now names all three directories the scan refuses.
3. **`--dir` was validated lazily.** `FIXTURE_DIR()` ran on the first receipt, so a tree with no fixtures accepted `--dir /tmp/out`. Validated at parse time now.
4. **`release` counted a day that does not exist and an empty post.** `2026-13-01` matched the date shape; a post that was frontmatter and nothing else matched as an announcement. Both are findings now (`isDate`, and a body check after the frontmatter). The tool's own release fixtures were frontmatter-only, so they carry a body - the shape every post in this repo has.
5. **`plan` printed `proof still runs` for a row whose date had not arrived.** The not-due reason was skipped when a `decision` was recorded, so the only visible blocker was the proof. The row says `not due until X - the decision on the record allows an early death` now.

Considered and declined, with the reason: `drift` ignores the state doc's `date:` (its documented contract is the `commit:` and `version:` lines), and `check` does not require `retiredBy` on a tombstone (no SPEC statement requires it, `retire` always writes it, and 17 test fixtures would change for a preference rather than a rule).

Probes that came back clean, recorded so they are not walked twice: 2000 entries over 5000 files (`check` 385ms, `plan` 392ms, `trace` 272ms, `page` 145ms); 6000 files under `.git`/`node_modules` skipped in 40ms; CRLF annotations and CRLF state docs; 15 malformed registry shapes, all refused by name with exit 2 and no stack trace; every `page --html`/`--md` value escaped (a `<script>` in `what` renders as text, a `|` as `\|`, a newline as a space); `verify` catching a laundered report by digest, by arithmetic and by the second run; the tombstone ordering cases (early death, before `since`, missing or malformed `died`).

## Round 29: the kind table the check did not read, and the page nobody re-rendered

1. **A `shim` or an `artifact` could carry a `replace` and pass.** The kind table in `what.md` and `registry.md` says both carry `null` - a shim is the translation, an artifact is the frozen thing - and `check` read the other five kinds' extra fields without reading this one. `back-target` refuses it now, with the two messages tested.
2. **Nothing re-rendered `docs/back.md` or `back/index.md`.** Both are published and generated, and `coreforge sync` does not know them: a tombstone added to `back.json` left the public /back page describing an older registry, and every check passed. `tests/content.test.cjs` renders the page to a temp file and compares both surfaces; proved to fail by adding a tombstone and not re-rendering.

Process note, paid for: the `release` gate reads `CHANGELOG.md`, so the battery has to run **after** the changelog edit. Round 28's commit edited the changelog after its battery run, and CI's `test` lane went red on `e8bf2b2` with `release-unreleased`. The bullets moved into `1.0.3`, which is the version this tree is at.

## Round 30: the bundle that was called a bug, and the kind table again

1. **`verify` on a bundle missing `back.json` printed `backstruct: internal error: ENOENT ...`.** The `bundle-missing` finding was already there; the digest leg then read the file anyway. Now a `bundle-drift` finding says there is nothing to compare.
2. **`verify` on a bundle missing `manifest.json` printed `is not JSON (Cannot read properties of undefined (reading 'toString'))`.** The parse is guarded on the body existing, and a test removes each of the four files in turn and asserts no `internal error` and no `Cannot read properties` reaches the output.

Probes that came back clean this round: a bundle dir with a stray file (refused), re-running `check --evidence` over its own bundle (overwrites, does not refuse), `package.json`/`back.json`/`docs/discussions`/the state doc as directories or files, every documented `trace` key (id, what, code, `file:line`, proof, migration, `registry:spec`, since/until, owner, decision, retiredBy, approver, why, plus the case-insensitive hint), `--` for a flag-shaped name (`trace -- --old`), `--max-behind` values (`0`, `-1`, `abc`, `1.5`, empty, huge), and odd manifest versions (`1.0`, `v2.5.0`, `2.5`, empty, missing, not JSON) - each refused by name.

## Round 31: the probes that came back clean, and one false alarm of my own

No new defect. Written down because "nothing found" is only worth saying if the probes are named:

- every documented `trace` key, plus `trace -- --old` for a flag-shaped name (the docs name the separator, and the parser honours it);
- the verb between flags (`--json check`), `--help` in a directory with no registry (exit 0, reads nothing), a foreign flag (`check --state` names `drift reads it`);
- a type-fuzz over sixteen entry fields with four wrong types each, plus every `fixtures[]` element shape: the loader refuses each by name, and no run printed `internal error`, `Cannot read`, or `TypeError`;
- the offline fixture path end to end (`npm pack` a `./` artifact, `fixtures`, `check`), then tampering with the artifact and deleting it: `does not match its receipt` and `is gone - re-run`, both exit 1;
- odd manifest versions, `--max-behind` values, `package.json`/`back.json`/the state doc as directories;
- every internal docs link, and every finding id in `bin/` appearing somewhere in `docs/` or `web/src/shared/`;
- the deployed docs at `https://docs.creadev.org/backstruct/` carry this window's text (the `plan` reason, the `/back` tombstone, the new `back-target` clause).

The false alarm is worth recording: I "found" a silent pass in the fixture receipt gate by appending a byte to `.backstruct/fixtures/*.tgz`, but the glob matched nothing - the artifact lives one directory deeper, named in the receipt - so the tamper never happened and `check` was right to pass. The probe has to prove the mutation landed before it reads the verdict.

Also checked and left alone: `coreforge update --check` reports `1.10.3 -> 1.10.3` with `docs/connectors.md`, `docs/release-lanes.md`, `docs/theme.md` as conflicts. That is the documented behaviour for a modified shell file, not drift: this site's copies drop the template's `version:` frontmatter (no page here states one, and the frontmatter gate treats it as optional) and `release-lanes.md` carries the site's own "five places one number lives" section.

## Round 32 - the argument shapes, and the docs build

Probed the surface the type-fuzz cannot reach - the arguments and the filesystem - and every one came back named:

- `--root back.json` (a file) and `--registry src` (a directory) are refused with what they are, not EISDIR;
- `trace '.*'` says nobody wrote it down rather than matching everything - the search is exact, as the docs claim;
- `--evidence proof.mjs` (a file) and `--evidence /outside/the/tree` are refused, the second because a bundle is written into the repo it audits;
- `drift --state` against a state doc with a UTF-8 BOM and one with CRLF line endings reads the same `commit:` as the plain copy: the version leg still refuses, so neither encoding hides the commit line.

The docs build for real in this environment (`bundle install`, then `npm run docs`): 30 pages, no leftover Liquid, and every internal `/backstruct/...` link resolves. The only `pages.dev` string left in the output is the discussion post that describes the old value, which is prose about history, not a stale URL. The unit suite is 223 tests, all passing, and the tree still reports 47 gates with 2 skipped.

## Round 33 - the page that counted eight

Content pass on the docs surface, and the one gap it found was a description: `verify` landed in 1.0.3 and the CLI page's front-matter still enumerated eight verbs, and its `ok` sentence left `verify` out of the reporting group. Both fixed, and `tests/content.test.cjs` now reads that description against `--help` - proven to fail on the old text before the fix went in. The docs suite is 276 tests.

The prose elsewhere holds up: every finding code and verb has a page, the nav reaches every page, the /back render matches the registry, the landing builds 8 baked pages with a 7-entry sitemap and no audit failure. The six shell-owned pages that carry no `nav_order` are ordered by nav.yml instead, which is the shell's design, not a gap.

## Round 34 - the host the hints print

Checked the tool's own hints against the deploy. Three refusals print a docs URL, all three name `docs.creadev.org/backstruct/`, and the five paths a reader is sent to answer 200. The dead host from the 0.2.x era, `docs.backstruct.pages.dev`, still answers 404 for every path including its root, and nothing in the tree compared the hint to `site.config.js` - a rebrand is one field, and the hints would have gone stale silently.

Two gates now: the tool's docs URLs must start with the declared `docs.url`, and no markdown link in the README, the changelog, or a docs page may point at a `*.pages.dev` host. Both proven to fail on the defect (a perturbed hint string, an appended dead link) before going green.

Also re-ran recipe 8's transcripts against a real tree: the laundered bundle passes `sha256sum -c` with three OKs and `verify` prints the two `bundle-rerun` lines the page shows, verbatim. The docs page is honest.

## Round 35 - coreforge 1.10.4, and the face nobody wrote

Took the shell from 1.10.3 to 1.10.4 (it was the newest published; `update --check` was reporting 1.10.3 -> 1.10.3 with three conflicts, which is the modified-shell-file path, not a newer shell). The update wrote 4 shell files, added the docs font pair and `web/src/words.js`, merged `devDependencies.coreforge`, and staged five conflicts for the site-modified files.

Two real defects fell out of it. First, the shell declares `@font-face` at `/fonts/inter-var-latin.woff2` while `web/public/` is classified site-owned, so the update puts the face in `docs/assets/fonts/` and never in the landing's public tree: the landing requested a 404 and every browser fell back to DejaVu, silently. That is the exact bug 1.10.4 meant to fix, one directory over. The file is in `web/public/fonts/` now and `tests/pages.test.cjs` compares every absolute `url()` in the four stylesheets to `web/public/` - proven to fail when the woff2 is moved away. Second, the layout reads four font tokens the theme pack did not declare, and `THEME PACK` refused the tree until they were added; the theme is site-owned, so no update could have added them.

Merged the managed keys by hand: `web.mode` and `build.postbuild` into `site.config.js`, the preload into `web/index.html`, and the faces row plus a paragraph on where the file is declared into `docs/theme.md`. Deleted the staged copies. `update --check` now says `1.10.4 -> 1.10.4, up to date` and exits 0. Docs build carries `/backstruct/assets/fonts/inter-var-latin.woff2` in the head and the `@font-face`; the web build copies `dist/fonts/` and the CSS points at it. 279 tests, gates green.

## Round 36 - the refusal that depended on the typo, and the object that said less

Walked the refusal contract on both tools instead of the happy paths. backstruct came out clean on every probe: an unknown verb is refused before anything reads a path, an unknown flag is usage 2, a refusal under `--json` is one object on stdout with `error.code` equal to the exit code and nothing on stderr, `--root=value` and the verb-anywhere spellings both work, `--json=false` is refused, and every unparseable `--today` is named.

tresridge had the defect. `unknown-command` is documented as "the first argument is not one of the verbs", but the tree guard ran first: `frobnicate` alone said `frobnicate needs a tree path` (`usage`), `frobnicate nowhere` said `tree-not-found`, and `frobnicate <a directory above the root>` said `not-a-tree-root`. The documented code was reachable only when the typo happened to carry a valid tree root - the one spelling a host would never test. The guard now runs before the path, against the `COMMAND_FLAGS` table that already listed the verbs, and the unreachable fall-through branch is gone. Six spellings pinned in `test/cli.mjs`; five of them fail against the old binary.

Then the JSON contract itself: `verify --json` in backstruct answered `{ok, bundle, files, findings}` while the human line also printed the finding count, the bundle's date, and both versions when a bundle was re-judged by a different grammar. That is the data that separates "reproduced" from "reproduced by something else", and a CI gate reading the object could not see it. The object carries `date`, `reproduced`, `registry`, `cutBy` and `judgedBy` now, `docs/evidence.md` lists the shape, and the test reads the human line and the object together.

backstruct: 280 tests, gates green. tresridge: 326 CLI checks, battery clean, 39 gates.

## Round 37 - the announcement for the wrong version

`release` is the verb that decides whether a version is shippable, so it is the worst place for a pass that is not one. Its post matcher was `v1\.0\.0(?![0-9])`: the lookahead closes a digit and stops there, so `docs/discussions/v1.0.0.1.md` announced `1.0.0`. The docs promised a "whole version token" and the token was not whole for a dotted suffix. The boundary closes `\.\d` now, and the leading `v` became optional - `1.0.0.md` is the same token as `v1.0.0.md`, and the old matcher answered "no post for v1.0.0" about a file sitting in the directory. Four names that must not announce `1.0.0` and four spellings that must are pinned in the tool battery.

Also closed: `verify --json` now carries the facts its human line prints (`date`, `reproduced`, `registry`, `cutBy`, `judgedBy`) - SPEC 1 promises the object is the same data, no less, and a consumer could not tell a reproduction from a reproduction by another grammar. PR #44, merged.

And the "seven gates" question from T3 is settled: `check` emits exactly seven `back-*` gates (`back-code`, `back-dates`, `back-order`, `back-proof`, `back-silent-alias`, `back-target`, `back-tombstone`). The landing page and `what.md` are right; the `bundle-*`, `drift-*` and `release-*` gates belong to the other verbs. No defect, and no copy change.

tresridge: `unknown-command` was reachable only when the typo carried a valid tree root (`frobnicate` alone said "needs a tree path", `frobnicate nowhere` said tree-not-found). The verb is judged before the path now; six spellings pinned; PR #116 merged. The SPEC's `doctor --json` enumeration was one key short (`probableDeclaring`); both key lists are compared against the SPEC in the battery now; PR #117.
### The same defect, one verb over: `drift --json`

`verify` was not the only object that said less than its line. `drift` prints `STATE.md agrees with /tree (commit d531448..., version 1.0.0)` and emitted `{ ok, findings }`. A host that embeds the verdict gets `ok: true` and no way to know which commit it was true about - the pass over the wrong stone and the pass over the right one are the same payload. `commit` and `version` are in the object now, and the test in `tests/tool.test.cjs` asserts both against the `HEAD` it just committed.

The table in `docs/cli.md` had also gone stale behind #44: it still listed `verify` as `{ ok, bundle, files[], findings[] }` after the object grew `date`, `reproduced`, `registry`, `cutBy` and `judgedBy`. A JSON table that a host is meant to build against is a contract, and a contract that lists five of ten fields is wrong in the direction that costs a caller the most. Both rows are current now.

### CI ran 39 of 50 gates, and the one it skipped refuses a moving tag

The workflow's tree lane called `npx --no-install coreforge check`. The battery (`npm run gates`) calls `coreforge check --all`. Diffing the two runs by gate name: 11 gates only the battery ran - ACTION PINS, CHANGELOG, DISCUSSION, PACK, OWNERSHIP, TEST REACH, BIRTH-GATE, PRESTRUCT PINS among them.

ACTION PINS is the one that matters. It walks every `uses:` in `.github/workflows/` and refuses a ref that is not a full SHA. That gate never ran on a pull request. A contributor could add `uses: actions/checkout@v4` - a mutable tag any upstream compromise can retarget - and the battery would merge it green, in a repo whose workflow header says "Pins are EXACT (a moving `latest` is a supply-chain hole)".

The existing parity test could not see it: it asserts CI's lanes are a subset of the battery's, and `"coreforge check --all".includes("coreforge check")` is true. The subset is satisfied by running less. The new assertion reads the tier itself, and it was proved by cutting `--all` back out and watching it fail.

CI runs `--all` now: 50 gates, 2 skipped (the two that only mean something in the shell's own repo).

### `verify` blamed the tree for the directory you stood in, and `--pkg` ate absolute paths

The evidence bundle records the registry's *name* (`report.registry`), not the tree's path. `verify` therefore judges the tree at `--root`, default the current directory. Run it from another tree and the digest differs - and the finding said "the tree moved since the bundle was cut, so the report is about a different registry; cut a fresh bundle". The registry had not moved. The reader is told to cut a bundle when the fix is one flag.

The report already carries `project`, and so does the tree's registry, so the finding can tell the two causes apart: `the tree at /workspace/project/backstruct is project "backstruct", this bundle audits "fixture": verify is reading another tree, so pass --root <the tree the bundle audited>`. The stale-bundle sentence stays for the case it describes.

The same walk found `--pkg` joining its value onto the root: `--registry`, `--state`, `--changelog`, `--dir`, `--evidence` all `resolve(ROOT, ...)`, which honors an absolute path; `--pkg` used `join`, so `/tmp/pkg.json` became `<root>/tmp/pkg.json` and the run refused with "is not a regular file" about a file that was right there. It resolves like the others now, and the test reads the flag both ways (agreeing version passes, disagreeing version is a finding).

## Round 39 - walking every verb against a judge

Each verb was run against a tree built to fail, and against a bundle built to lie.

- `drift` refuses `--state` missing, a state document that is not there (`no state document at ... - a stone that is not there cannot be compared`), and `--max-behind abc` (`not a whole number of commits`). All exit 2.
- `--json` answers an object on all eight reporting verbs, including failure paths (`verify /tmp/none`, `drift` with no state file) - the contract in `docs/cli.md` that `ok` is always present holds where a caller most needs it.
- `page` escapes a `|` in `decision`/`why` as `\|` and folds a newline into a space, so a row cannot break the table it lives in. A backtick in an `id` is refused at load by the id shape, which closes the code-span vector before the renderer sees it. `page --md X` writing `back/index.md` as well is documented ("also write"), not a stray file.
- `verify` judges a tampered bundle: editing `report.json` to `ok: true` with `findings: []` and recomputing every digest in `SHA256SUMS` still fails twice over - `bundle-manifest` (the manifest carries its own digest of the report, so the sums cannot launder it) and `bundle-rerun` (the second run found 5 findings, the bundle records 0; the second run says ok=false, the bundle says ok=true). Exit 1, 3 findings.
- `fixtures` refuses a URL and a `../` spec at load (`is not a package spec or a path in this tree`), and reports a missing committed artifact as a finding with the errno, not a throw.
- A closed pipe was probed here too and did not reproduce: the report is bounded (a 2000-tombstone registry still prints 663 bytes), so the single write lands before the reader closes. No guard was added without a failing case.

## Round 40 - the prose that quotes a shape

The registry grammar page and `docs/what.md` both quote the id rule as `^[a-z][a-z0-9-]{2,40}$`. Rewriting both to `{2,30}` passed all 283 tests: the loader still accepted forty characters, the page said thirty, and nothing compared the two. A reader who trusted the page would rename an id the tool allows; a reader who trusted the code would write one the next release refuses.

`tests/content.test.cjs` now collects every `^...$` shape quoted in the docs and requires it to exist as a regex in `bin/backstruct.mjs`. Proven both ways: the docs at `{2,30}` fail, and the code at `{2,30}` fails against the docs at `{2,40}`.

Checked and already gated in this repo, for the record: an invented gate id in `docs/gates.md` fails two checks (the code emits exactly the documented ids, and the SPEC and the gates page name the ids the code emits).

The changelog entry for this landed under `[Unreleased]` and CI refused it: `release-unreleased: CHANGELOG.md: Unreleased still carries entries while a dated version exists`. The local run that missed it was `npm test` plus `npm run check`; the battery in this repo is `npm run gates`, which also runs `coreforge sync --check` and `backstruct release`. The entry is in `[1.0.3]` now, where the pending version's notes live, and `backstruct release` answers `1.0.3 has a dated changelog entry and an announcement`.

## Round 41 - a suite the runner never picks up

`npm test` here is `node --test tests/*.test.cjs`. All twelve files match, so nothing is wrong today - but the glob is the only reach a suite has, and a file named `tests/gates.mjs` would pass by hand and run in no lane. That is exactly what was found in tresridge this pass: `test/hardening.mjs` and `test/cycle-memo.mjs`, 46 checks, run by nothing.

`content.test.cjs` reads `tests/` and refuses a file the glob does not match (with a `test-reach: allow` header for a deliberate non-suite), and refuses a `test` script that stopped running the glob it reads. Proven by mutation: `tests/orphan-probe.mjs` fails the check, 285 pass with it removed.

## Round 42 - the --json examples were prose

`docs/gates.md` publishes the `check` report shape and `docs/cli.md` publishes the refusal shape; nothing read either. `"msg"` -> `"message"` in the gates page passed all 285 tests, and a finding attributed to a gate the tool cannot emit passed too.

`content.test.cjs` builds a scratch registry in a temp directory and runs this build against it: one `check` report, a usage refusal (exit 2), and a tree-caused refusal (exit 1, `retire` with a live proof). Every fenced JSON block in `docs/` that claims one of those shapes is held to the real one - key paths at every depth, `error.code` equal to an exit this build returns, and every gate named in the snippet one the tool can emit. Four mutations, four refusals; the honest tree is 286 pass.

## Round 44 - the link that lands nowhere

The docs are the shipped surface and every internal link in them is a claim about a page the site publishes. Nothing compared the two. The content battery now resolves all internal links against the permalink set and every anchor against the headings of the page it names; the `retire` paragraph links to the tombstone section, which exercises the anchor half.

Mutation-probed both halves: a typo'd page (`/backstruct/whyy/`) and a moved permalink each fail by name, and a typo'd anchor (`#the-tombstoene`) fails too. 287 tests.

## Round 45 - the warning that started before the surface

`back-dates` judged `deprecatedIn` after `until` and not `deprecatedIn` before `since`: a record could be born in 2.0.0 and deprecated in 1.0.0 and `check` said PASS. The mirror is refused now; born-deprecated (`deprecatedIn == since`) stays legal. Mutation-probed: the new case fails with the check removed and passes with it. 288 tests, gates green.

## Round 47 - the CLI table, one direction

`docs/cli.md`'s table was judged help -> table only. A ghost flag row and a ghost verb row both passed all 18 content tests. Both are refused now, by name; suite stays 288 pass.

## Round 48 - the release notes that said nothing

`release` refuses a post that is frontmatter only, and accepted `## [1.0.3] - 2026-12-20` with an empty body - "has a dated changelog entry and an announcement", rc 0. The section must now carry a line that is neither blank nor a sub-heading. Tested three ways: empty body, sub-heading only, and the shipped shape. 289 tests, gates green.

## Round 49 - the gates nothing made fire

The docs and the code agree on the gate ids, so every documented gate is emitted. Nothing asked whether one can fire: four (`bundle-agree`, `bundle-json`, `drift-version`, `release-changelog`) were exercised only through message text, and each could have gone silent with the suite green. The content suite now reads the ids out of the tool and requires a test to name each; the four have fixtures. Renaming `drift-version` in the tool reds the census by name. 292 tests, gates green.

## Round 51 - the page the build never heard of

`routes.jsx` renders the router; `site.config.js` `routes` drives the sitemap, the prerender list and the meta. Nothing compared the two, so a page in one list and not the other shipped without HTML, a sitemap row or a description, and every gate stayed green. Both lists are read and compared now, and each route must carry a title and a description. Probed both ways: a ghost `/ghost` in `routes.jsx` fails, an empty `/kit` description fails by path. 293 tests, gates green.

## Round 52 - the receipt the docs quote

Four pages quote the tool's own receipt lines and nothing compared them to a run. The content suite now runs `check` on a clean fixture and on one with a finding, and requires a page to carry both lines verbatim. Probed: rewording the PASS line fails with the new sentence named. 294 tests, gates green.

## Round 53 - a button that points at no page

The landing links into the docs by slug (`${site.docs.url}/how/`) and nothing read those links; the docs link test only walks `docs/*.md`. The content suite now reads every docs `permalink:` and every docs-url link in `web/src/pages/`, refusing a slug with no page. Probed: `/bak/` in `Home.jsx` fails by file. 295 tests, gates green.

## Round 54 - an announcement for a version nobody released

Walked the discussions lane with a hand-written post: frontmatter, index row, `staged - not on npm yet` cell, newest-first position. Doctor PASS, 295 tests pass, gates rc=0 - and the version did not exist. The discussion check judges the *shape* of an announcement and never the *claim*. Added a content test: every announced version is a CHANGELOG `## [...]` entry, every index row names one, and every release but `0.1.0` (pre-site) has a post. Probed: `announcing-v9.9.9.md` fails by filename. 296 tests, gates green.

## Round 55 - a byte-order mark that published the YAML

Prefixed `web/src/shared/why.md` with a BOM and ran `npm run sync`: the frontmatter parse missed, so `docs/why.md` got `title:` and `nav_order:` rendered as body text under a rule, lost its title and its nav order - and `sync:check` passed, because it compares the tree against the same broken derivation. 297 tests and `gates` were green through all of it. Added a content test: no BOM and no CRLF in any docs source, and no sync-generated page carries a frontmatter line in its body. Both halves probed (BOM prefix fails by file; a planted `title:` line fails by file). 297 pass, gates rc=0, build rc=0.

## Round 56 - the /back page called itself two things

Emptied `docs/theme.md`: no gate noticed - the link walk needs an inbound anchor and theme.md has none (emptying `docs/registry.md` only failed because docs/cli.md anchors into it). Added a page test (title, description, H1 == title, >= 100 words) and it immediately found a real split: docs/back.md's H1 and frontmatter title were two different names for one page. `backstruct page` now derives both from one string. 298 pass, gates rc=0, sync:check rc=0, build rc=0.
## Round 57 - a pack code could cite a section nobody wrote

`packs/public/backstruct-relations/refusals.json` gives every code a `section`; nothing read it. Set to `no-such-profile` and to `15`: 298 tests passed and `lint:relations` reported 0 problems. `lint.mjs` now reads `SPEC.md`'s `## N.` headings and refuses any section that is neither a heading nor the literal `profile`, with floors on both scans. Probed both bad values by hand (named file and code), restored clean. The same hole was fixed in tresridge's packs in its own PR.

## Round 58 - a tool that could not say what version it was

`backstruct --version` in a tree with no `package.json` beside the bin printed `0.0.0` and exited 0; so did a manifest that would not parse, and one carrying `"version": "banana"`. The audit bundle written from there recorded `tool.version: "0.0.0"`, and `verify` compares bundle versions to decide whether a grammar moved. The `try`/`catch` that swallowed this is gone: an unreadable manifest is exit 2 naming the path, a non-`X.Y.Z` version is refused by name, and a test pins `--version` to the manifest. Probed all three by hand in a lone copy of the bin.
## Round 59 - a vocabulary that would not parse, judged as one that said nothing

Truncated `packs/public/backstruct-relations/refusals.json`: the relation lint died on a raw `SyntaxError` and never reached the section gate. The same shape in tresridge's `check-vocabulary.mjs` was a silent pass - `try { ... } catch { /* declares nothing */ }` around the parse meant a second pack satisfied the count floor while the broken one went unjudged (probed: planted `packs/public/probe-pack/refusals.json` = `{ "codes": [ `, gate printed `vocabulary consistent` with 15 codes, exit 0). Both now refuse by name; tresridge's case is a hardening check that copies the real tree, plants the pack, and requires exit 1 naming the file - and it fails when the catch is restored. 300 pass in backstruct, 40 hardening checks in tresridge.

## Round 61 - a count in the description no test computed

`site.config.js` claims "seven gates and nine verbs". The tagline count test read `docs/*.md` and `README.md` only, and only the comma spelling, so the identity's two copies (`site.config.js`, generated `web/src/site.config.js`) and the shared prose under `web/src/shared/` were never judged - the description is the meta description on every page and on the docs site. The test now reads all of them in both spellings; false counts in either copy red it by name (probed both).

## Round 62 - a flag the parser takes and the help never lists

Added `--ghost` to `SWITCH_FLAGS` only: 300 tests passed. Every flag case reads `--help`, so the parser's own tables (`VALUE_FLAGS`, `SWITCH_FLAGS`, `GLOBAL_FLAGS`, `VERB_FLAGS`) were never in front of a check - an accepted flag that is documented nowhere, and quietly a no-op for every verb that does not read it. New case: both directions parser<->help, plus VERB_FLAGS verbs and flags. Also folded the help's `check   the seven gates` line into the count test. tresridge already had this check (`every flag a verb accepts is shown in the docs`, 367 CLI checks); probed it with `--ghost` there and it refused by name.

## Round 63 - the tamper claim, the retire flow, and the reach of a page

Confirmed the flagship claim holds, and found no defect in three walks:

- **`verify` on a tampered bundle.** Cut a bundle from a failing tree (`ok:false`, 2 findings, rc 1), rewrote `report.json` to `ok:true`/no findings, recomputed every digest in `manifest.json`, and rebuilt `SHA256SUMS` from the new bytes: `bundle-rerun: report.json: the second run found 2 finding(s), the bundle records 0` and `the second run says ok=false, the bundle says ok=true`, rc 1. An honest bundle whose report says failure and matches the re-run is rc 0. So `verify` re-runs `check` against the bundled registry and does not trust the stored report.
- **`retire` end to end.** Refused while the proof file still existed (naming it), refused an approver equal to the owner (SPEC 7.5, with or without `@`), refused `--today` with the flags it does take; on a clean run it wrote the tombstone with `died`/`decision`/`retiredBy`/`approver`, dropped the entry, and `check` then passed with `trace` printing `died profile-flag`.
- **An orphan docs page.** A new `docs/probe.md` was refused three ways: the frontmatter gate by file and field, and two tests - the page's own title/description/H1/body, and `every docs page is reachable from the nav`. It was not a silent pass.

The live surfaces were read too, not assumed: `docs.creadev.org/backstruct/` 200, `pagefind/pagefind.js` 200 (the Cmd+K search has an index), `/backstruct/back/` 200 with one H1 name and the same name in `<title>`, and the landing's `/kit` 200 with a title, a description and a real H1.

## Round 64 - the three staged patches become one release

1.0.1, 1.0.2 and 1.0.3 were staged in the repo and never published (`npm view backstruct versions` is `0.9.0`, `1.0.0`), so three patch numbers described one unreleased body of work, each with its own post and index row. They fold into 1.1.0: three `## [X.Y.Z]` sections become one, all 92 bullets kept and regrouped under Added/Changed/Documented/Fixed with the two original paragraphs retained and labelled ("**Staged as 1.0.2.**", "**Staged as 1.0.1.**") so the narrative survives the merge. The three posts become one (`announcing-v1.1.0.md`, "a green run that judged nothing"), the index keeps one row, the manifest and root lock move to 1.1.0, and the README status line follows. Why a minor and not a fourth patch: the release adds surface (`verify`, `check --evidence`, `drift --json` commit/version) - the exit codes that moved are the ones that reported success for a run that judged nothing. The first fold dropped every bullet, because `body()` was handed the parsed tuple instead of its `subs`; caught by counting bullets in the result (0 against 92) before anything ran. `check`, `release` ("1.1.0 has a dated changelog entry and an announcement"), `sync:check`, 301 tests, `coreforge check --all` and doctor (50 gates) all green at 1.1.0.


## Round 65 - three surfaces that judged a spelling instead of a file

Walked the annotation pipeline, the page generator and the argument parser with a scratch tree, and each one had a place where the right answer depended on how a value was spelled.

- **`code` locations and the annotation scan spoke two spellings.** `code: ["./lib/a.mjs"]` passes the loader's containment test, and the scan records `lib/a.mjs`, so the two never met: a file whose annotation sat on line 1 was reported as `no BACKSTRUCT: legacy-thing annotation in ./lib/a.mjs`, exit 1. `lib//a.mjs` and `lib/./a.mjs` failed the same way while `lib/a.mjs` passed; directory locations (`./lib`) always worked, because that branch walks the directory instead of comparing strings. The file branch normalises the location the way the scan does, and the three spellings still fail on a file with no annotation (probed both directions plus `:line`).
- **The generated page could be written unparseable.** `page` escaped the HTML and the table cells and left the frontmatter as plain YAML scalars, so `project: "a: b"` wrote `title: /back - what a: b still carries...` - a `ScannerError` for PyYAML, produced by a `page` that exited 0, and the docs build would have carried it. Every frontmatter value is a quoted scalar now; `a: b`, `a #b`, `a "b" c`, `- a`, `[a]`, `*a` each parse back to the exact name. `U+0085`, `U+2028` and `U+2029` were the other half: a YAML 1.1 parser reads them as line breaks and the title silently ended at the character, while the tab beside them was refused. All three are refused by name now, and the refusal spells them as escapes so the message itself stays on one line. `docs/back.md` regenerated (two quoted lines).
- **A flag given twice silently won.** `backstruct check --root /tmp/a --root .` judged the second tree and said nothing about the first, at exit 0 - the duplicate-key defect the loader refuses in `back.json`, spelled on the command line. A value flag stated twice is a usage error naming both values; switches carry none and may repeat. `docs/cli.md` says so.

Checks: PyYAML parse of the generated frontmatter before (ScannerError) and after (exact round-trip); the four spellings each pass with an annotation and fail without one; a repeated `--root` exits 2 naming both values. 305 tests (was 301), `check` PASS, `coreforge check --all` 50 gates / 2 skipped, `sync:check` PASS, `release` PASS.

## Round 66 - the walks that held, and two asymmetries worth naming

End-to-end on a scratch tree instead of a read of the code: `check` -> `check --evidence` -> `verify`, then `plan` -> `retire` -> `check` -> `trace`, then a real npm fixture.

- `check --evidence ev` on a clean tree, `verify ev` -> 3 files, digests agree, "report reproduced (0 finding(s))". Deleted the proof, `plan` printed the blocker and the early-death reason; `retire --version 1.5.0 --approver @q --decision x#1` wrote the tombstone and `trace` printed `died old-flag: --old -> --new (died 1.5.0, x#1)`; `check` then refused the still-live annotation by name (`is retired - the annotation must be BACKSTRUCT-TOMBSTONE: or gone`), and the tombstone form passed.
- **Bundle drift.** Cut a bundle from the passing tree, edited the tombstone's `decision` in `back.json`, `verify` -> rc 1: `bundle-drift: back.json: is not the registry the bundle copied (691cd899bd0c... vs a21e5cfd4f9b...) - the tree moved since the bundle was cut`. The honest failing-tree bundle from round 63 still reproduces at rc 0 with its findings listed.
- **Fixtures, for real.** `fixtures` materialized `npm:left-pad@1.3.0` (870c0fe10962) into `.backstruct/fixtures/<entry>--npm--left-pad-1.3.0/`; `check` passed; `printf 'tampered' >> the tarball` -> `does not match its receipt (2402cfec8d22 != 870c0fe10962)`; deleting `receipt.json` -> `no receipt for npm:left-pad@1.3.0 - run backstruct fixtures`. The tests had never left the network out of it.
- **Refusals still refuse.** `--dir .backstruct/fixtures` behind a symlink to `/tmp` -> `is a link out of the tree`; `--evidence ev2` on the same escape -> same; `plan` and `page` on a registry with `kind: "nonsense"` -> rc 2 naming the entry, before any output; `retire` refused the owner as approver, a live proof, and `--today`.
- Two asymmetries, checked and left alone: `--registry ../othertree/back.json` is accepted and the bundle copies it (`4 file(s)`), which is consistent - the registry's own paths resolve against `--root`, and `verify` re-runs against the copy - and `--state` may name a document outside the tree, which is what a state doc is for. Neither is a claim about evidence inside the tree, which is what `proof`, `code` and `replace` are.

No defect found in this walk; the three from round 65 were the round's findings.

## Round 67 - the assertion that read the wrong run

The duplicate-flag test probed two spellings (`--root a --root b` and `--root=a --root b`) and compared `errorOf(r)` twice, so the `=` half was judged only by its exit code: the message check passed on the first run's text whatever the second said. It reads its own run now and names both values (`--root is given twice ("/tmp/bs-edge-..." and "/tmp")`). Found by reviewing the assertions I had just written, which is where this class of defect lives: a copy-paste in a test is a gate that judges the neighbouring case.

Also probed and left alone: an id annotated twice in one file (`BACKSTRUCT: legacy-thing` on two lines) passes - the different-notes case is cosmetic, and the retired-id half is covered, because the live/tombstone comparison iterates every annotation rather than the first. And an id that prefixes another (`legacy-thing-2` for `legacy-thing`) is refused in both directions: no false match, and the unknown annotation is reported.

305 tests, `coreforge check --all` 50 gates / 2 skipped, `sync:check` PASS, `release` PASS.

## Round 68 - the A/B question, and a game joins the fleet

Answered the standing question "does or could backstruct support A/B" with a PRD rather than code: `labs/prd-ab.md`. The short answer is that an experiment is this registry's own models with the polarity switched - two surfaces alive at once, one destined to die - so `code`, `proof`, `owner`, `why`, `until` and `decision` are already the right fields. What is missing is the pairing, the switch (one read point, annotated `BACKSTRUCT-EXPERIMENT: <id>`), the split (`proportional` with an allocation, or `switched` with none), and the winner. Five gates, no new verb, additive under `spec: 1`, two ordering constraints spelled out (the vocabulary gate refuses a code citing a section nobody wrote; the gate/verb counts are asserted in seven places). Not built.

Two probes paid for the PRD's receipts. **The loader refuses an unknown top-level key** (`unknown field "experiments" - the fields are the ones in SPEC 1 section 2`, exit 2), so a typo'd experiment block cannot sit in a registry looking checked - which is why the feature is a deliberate surface change and not a key that quietly starts being read. **The pypi fixture path works end to end**: `six==1.16.0` with no receipt is a `back-proof` finding, `fixtures` writes `six-1.16.0-py2.py3-none-any.whl` with a digest, and the next `check` is green - the receipt an arm would carry.

dhaupin/synmergia is now in the audit fleet (a Godot MMORPG that declares its content graph through tresridge). Its first touch found three undeclared `_id` fields in `game/data/relations.json` (`undeclared-edge` at 1.3.0), one dead `npc_offerings.dialogue_id` edge, and 13 curated rows carrying a `note` key the next tresridge refuses - a generated declaration drifting with no lane running its `--check`. Fixed in synmergia#380 (regenerated: 58 families, 1298 records, 2525 edges, 0 violations at 1.2.0 and 1.3.0); the missing lane is named as still open. The game is also the PRD's first real consumer: its labs already call `SYN_SKIN_MERGE=1/0` "a native A/B override" and record no hypothesis, metric, deadline or winner anywhere - the exact artefact `labs/prd-ab.md` describes, and the reason `split: switched` exists.

## Round 69 - the shell's own check names a write it never performs

The pinned shell is 1.10.5. `npx coreforge update --check` on this tree exits 1 and prints:

```
coreforge update: 1.10.5 -> 1.10.5 (check: nothing is written)
conflicts: docs/connectors.md, docs/release-lanes.md, docs/theme.md
would change: CHANGELOG.md
next: run coreforge update to write those
```

Ran the write in a scratch copy (`/tmp/bsupd`, never this tree): it printed `siteChanged: CHANGELOG.md` and changed no byte of the file, staged the three conflicts into `.coreforge/updates/`, and exited 0. So the read-only line names a write that does not happen - the same defect class this repo exists to catch, one level down in the shell. It is already known upstream as coreforge#491 and fixed on `coreforge` main (`label` now reads `site-owned drift (kept)` in both modes, and the advice says the bytes are left alone; `--check` still exits 1 because the receipt is stale, which is a real write to the receipt). The pinned 1.10.5 predates the fix, so this site shows the old wording until the next shell release lands - nothing to change here.

Two facts recorded for the upgrade round rather than fixed in a docs PR: this site has three shell-owned docs whose bytes differ from the shell's (they stage as conflicts, which is the never-clobber rule working), and its receipt is stale against them, which is what the exit 1 actually means. Neither is a finding against this repo; both are work for the round that runs `coreforge update` for real. Also noted: no lane in this repo runs `update --check`, so the "fleet/CI probe" in AGENTS.md is external to these workflows - true by documentation, invisible in CI.

## Round 70 - the gate nothing tested, and the sweep that had to be taught to count

Twenty-four rounds of this audit have asked "does this green run judge anything?" of the tree. This one asked it of the suite. Every gate in the tool is one `add('<gate>', ...)` call, so the question has a mechanical form: silence one gate, run the batteries, and see whether anything reds. A gate whose mutation leaves 306 tests green is a gate nobody would notice going quiet.

`tests/mutation-sweep.sh` does that on a copy of the tree (the suites hardcode `bin/backstruct.mjs` relative to the repo root, so the mutation has to sit where they look). It reads the gate names out of the source rather than a list in the script, so a gate added tomorrow is swept without editing it.

First run: **24 gates, one uncovered - `bundle-manifest`**. All four of its refusals could stop firing and the suite stayed green, because the gate appeared only inside a `doesNotMatch` in the CRLF test. It is not a cosmetic gate: it is the one that holds the manifest's `files[]` against `SHA256SUMS` and against the bytes, including the row no digest check can hear - a bundle whose `SHA256SUMS` omits the manifest itself, the document an auditor cannot otherwise check. Four tamper cases now name it (a row with no name, a row the sums never carry, a recorded digest that is not the bytes while the sums still agree, and the deleted manifest line), and silencing the gate reds them.

The sweep had to be fixed before its own table meant anything: `String.replace` with a string pattern patches the **first** match, and there are three `add` definitions in the tool plus drift's. The first run guarded one of them and printed `bundle-* 0` for five gates that were never mutated - a sweep measuring itself and reporting a clean table, which is precisely the defect it exists to find. It now patches every definition and refuses to run unless `definitions == guards`. Re-run after the fix: all 24 gates have at least one test that reds when they are silenced - `back-code` 28, `back-proof` 18, `back-dates` 15, `release-post` 10, `back-tombstone` 7, `release-changelog` 6, `drift-commit` 5, `back-target` 4, `release-pkg` 4, `drift-provenance` 4, the rest 1 to 3, `bundle-manifest` 1 (the new test).

Then the loader, fuzzed rather than read: 29 mutated registries through `check --json` - a dropped field, a number where a string belongs, `entries: null`, an entry that is an array, an uppercase id, an unknown kind, `code` as a string, an empty location, `until` as an object and as an array, a blank `since`, `why: null`, `resolves: "no"`, `fixtures` as an object, a fixture URL, three bad globs, a numeric comment marker, a bogus `untilScheme`, a tombstone that is an array, a `__proto__` key, a U+2028 in the project name, a 400-digit version, a 400-character id, `spec: "1"`, an unknown root key, a tombstone for a live id, and one location listed twice. Every one refused with exit 1 or 2 and a parseable `{ ok: false, error }`; none crashed, none printed a stack, none exited 0.

Suite: 306 tests, 0 fail. `npm run check` PASS, `sync --check` clean. `bash tests/mutation-sweep.sh` PASS, 24/24.

## Round 71 - the pipes nobody read, and the one that hung every verb at import

Round 70 asked whether each gate had a test. This one asked the same of a refusal the tool already knew about: a FIFO where a file belongs. `readFileSync` on a pipe blocks until a writer appears, and `writeFileSync` blocks until a reader does, so the process prints nothing and never returns - the shape of failure that reads as a hung CI job with no failing line.

The registry and the drift state were refused for exactly this (round 62's fixes, still tested). Six other paths were not.

Confirmed by probe, each with `timeout` on a scratch copy:

- `page --md back/fifo.md` - `writeFileSync` after the guards; exit 124, no output.
- `fixtures` with a FIFO at `.backstruct/fixtures/receipt.json` - the `isRegularFile` guard lived in the `catch` the blocking read never reaches; exit 124.
- `release` with a FIFO named `CHANGELOG.md` - read straight after `existsSync`; exit 124.
- `verify` with the tree's receipt replaced by a pipe - the comparison read; exit 124.
- **The tool's own manifest.** `TOOL_VERSION` reads `new URL('../package.json', import.meta.url)`, which in a *checkout* is the tree's `package.json` - so a pipe there hung `check`, `plan`, everything, at import, before argv. Found because the first fix (guarding `projectVersionKnown`) left the hang in place, which is what a probe is for.

One helper (`isPipe`: exists and is neither file nor directory) now guards all of them, and five new tests in `tests/gates.test.cjs` build a real `mkfifo` and assert the "not a regular file" answer with `r.signal === null` - the same shape as the three FIFO tests that were already there. Mutation-proven one guard at a time: removing `isPipe` from any of the five makes its test fail with "the run was killed - it blocked on the FIFO", so the sweep's question is answered for these too.

Suite: 311 tests, 0 fail. `check` PASS, `sync:check` clean.

## Round 72 - the page that wrote one file and named another

Round 71 was about pipes; this one is the same shape one step quieter: a write that *happens*, to a file the report does not name.

`page --md outdir/x.md` with `outdir -> docs` (both inside the tree) writes `docs/x.md` and prints `wrote outdir/x.md`. `escapesTree` only refuses links that leave the tree; the registry/manifest/cache guards compare the *resolved* path, so the write was allowed - and the `wrote` list, which is the only record of what changed, named the link.

The sharper case is a `--md` that is itself a link: `docs/back.md -> ../README.md` resolves to a real file the tool has no rule about, so `page --md docs/back.md` would rewrite `README.md` and report `wrote docs/back.md`.

Guard: after the protected-path checks (which keep their specific messages - a link onto `back.json` still says so), if the path the write lands on differs from the path spelled, the run refuses and names the file to pass. A file that does not exist yet is resolved by its directory, so `outdir/x.md` is caught before anything is created.

Mutation-proven: reverting the single `die` makes the new test fail with `backstruct page: wrote back/index.md`.

Suite: 311 tests (100 in the edge battery), 0 fail. `check` PASS. All three repos were already `staging == main` before this round (backstruct `7edb76d`, tresridge `d56edfd`, synmergia `010faa9`).

## Round 73 - the content pass before the cut, and the contract that was a verb behind

The 1.1.0 cut is a claim about what a reader will find, so this round read every surface that describes the tool and asked the same question the gates ask: is this still true?

**The SPEC was the surface that had not caught up.** Section 5 said *eight verbs* and had no row for `verify` - which shipped in this release, is in `--help`, on the CLI page and in the README. Section 6 said "seven, exact semantics" and never mentioned the ten `bundle-*` gates the evidence model rests on, and 7.6 still read as if `sha256sum -c` were the audit. It now names the verb, says where the seventeen receipt-verb gates live, and describes the second judge: a laundered report passes every hash check ever written.

**The landing showed seven of twenty-four gates.** `check` runs seven, and the tagline counts those on purpose (the count test pins it to the `back-` codes). What was missing is the rest: the What page now carries the ten `bundle-*`, four `release-*` and three `drift-*` gates with what each judges, because a reader who adopts `verify` should be able to see what it will tell them.

**Four links, and the menus that carry them.** The README's front door is now Website · Docs · npm · GitHub · creadev.org. The web menu gains Docs; the docs sidebar gains an Elsewhere group (Website, npm, GitHub) and the docs footer names the Website and the repo beside npm. The docs menu links are drawn from `site.*` in the layout, not from `nav.yml` - that file is a scanned surface, and the brand census refused the literal on the first attempt, which is the gate doing its job.

**Gates for the gaps.** Three content tests: the README names all five URLs; npm and the docs are present in both menus and both footers (plus the docs config that makes the footer render at all - a `{% if site.npm_url %}` with no `npm_url` renders nothing and reads as pass); and the SPEC's verb count equals the help's. The SPEC count and the README's org link were mutation-checked, each red in its own words.

Battery: 315 tests, 0 fail; `npm run gates` 50 gates / 2 skipped / 0 fail; `coreforge doctor` 0 fail; landing 7/7 with both audits clean; the docs lane built the tree on the PR branch. Cut: `v1.1.0` tagged on `da949ae`, published through the ladder.

## Round 74 - four greens that judged the claim instead of the tree

The round before the tag was spent hunting the silent pass: a run that exits 0 while nothing was actually judged. Four probes found four. Each one is a check that read what the tool had been told instead of what the tree says.

**Two writers, one registry, one lost tombstone.** Every write verb reads the whole file, judges it, and writes it back under a rename. Four `retire`s started together finished with two tombstones, two live entries, and four success lines: each process read the registry before the other's rename, and the last write carried the other three away. The rename kept each file whole; it could not keep two writers apart. `retire` and `fixtures` now take `back.json.lock` (`O_EXCL`) around the read *and* the write, and a second run refuses by name with the holder's pid. A lock from a killed run is reclaimed when its pid answers no signal; an empty lock is a holder mid-`open` and is left alone; a symlinked registry locks the real file, so two spellings are one writer. The same round gave the fixture receipt the rename the registry already had: `check` beside `fixtures` could read half a receipt and blame the tree for invalid JSON.

**`verify` reproduced a receipt on a tree that had moved past it.** The bundle's subject was the registry and the receipt. The version - the axis every `until` is compared with - was not part of it, so a bundle cut at 1.5.0 and verified on a 1.7.0 tree printed `digests agree, report reproduced (0 finding(s))` while `check` on that same tree redded on `until 1.6.0 passed (at 1.7.0)`. The bundle now records `versionFrom` and `bundle-drift` refuses a manifest-supplied version that is no longer the tree's; a `--version` the caller asserted is the caller's, so a manifest that lags it cannot contradict the bundle, and `verify --version 1.5.0` re-judges the recorded question deliberately.

**`page` overwrote a hand-written page.** The guards knew the registry, the manifest, the cache, a pipe and a link that aliased another file. A plain `docs/index.md` was none of those, so `page --md docs/index.md` replaced the docs home with a generated table and printed `wrote`. The page names its author in its own first line, so the file carries the proof: a target that exists and does not name `backstruct page` is refused, and `--force` takes it over on purpose.

**An annotation with no comment was an annotation.** The scan asked whether the marker appeared anywhere to the left of the token, so `const u = "https://example.test/x BACKSTRUCT: legacy-one"` - a URL in a string - satisfied a `code` claim and the gate passed over an entry nothing marked. The marker now has to lead the token, with only a comment form's decoration between them (the `*` of a `/**` block). A trailing `// BACKSTRUCT: id` after real code still counts; the docs said this all along, and the code had not.

Battery: 323 tests, 0 fail (eight new); `coreforge doctor` 52 gates / 2 skipped / 0 fail; `sync:check` clean after moving the What-page edit to its source. No tag, per the standing directive.

## Round 75 - the guard that read a mention

The page guard shipped an hour earlier and I probed it the way the last round probed everything: does it judge the file, or a word in the file? A doc that says "a generated page starts with `Generated by backstruct page`" - this repo's own `docs/cli.md` says it - counted as generated output, so `page --md docs/cli.md` would have replaced the CLI reference with a table and printed `wrote`. The guard was the defect it had been written to catch, one level down: it searched the whole file for the sentence the page writes.

The sentence now has to sit in the head: for markdown, under the page's own H1 (behind the frontmatter `--md` adds above it); for html, after the doctype, which now carries a comment naming the tool so the html form can prove itself too. A hand-written page, or a doc about the header, has neither. The repo's own `docs/back.md` and `back/index.md` regenerate byte-identical, so the tightening cost no surface; the html gains one comment line. Probe: quote the header in a doc, and the write is refused by name - the file survives.

Battery: 324 tests, 0 fail; `coreforge doctor` 52 gates / 2 skipped / 0 fail; `sync:check` clean.

## The pending cut, in changelog prose

`release-unreleased` refuses entries in `[Unreleased]` while a dated version exists, so the text for the next cut cannot sit in `CHANGELOG.md` between cuts. It waits here, verbatim, to be folded in by `coreforge release cut` or by hand at the cut:

Audit passes against real trees - an SDK with a deprecated export, a duplicate re-export and a node test as proof, then trees built to break one rule at a time - found four places where the tool said something it had not judged. Each one is a check that read the claim instead of the tree, and three of them let a run finish green.

### Fixed

- **Two `retire`s at once lost one of them, and both said success.** Every write verb reads the whole registry, judges it, and writes it back under a rename. Two runs that overlap each read the file before the other's rename, so the second write carried the first one's tombstone back: four `retire`s run in parallel on one registry finished with two tombstones, two live entries still in the ledger, and four success lines. The tool is now a single writer per tree: `retire` and `fixtures` take a lock beside the registry (`back.json.lock`, `O_EXCL`) around the read and the write, and a second run refuses by name with the holder's pid and start time - `back.json is held by another backstruct (back.json.lock, pid 4812 at ...)`. A lock left by a run that was killed outright is reclaimed when its pid answers no signal, so a cancelled CI job cannot wedge a tree; a lock file with no pid in it yet is a holder between `open` and its first write and is left alone, and the lock sits on the file a symlinked registry points at, because two spellings of one registry are one writer. The lock is released on every exit path, including the refusals that call `process.exit`. Five new tests walk the refusal, the reclaim, the release, the empty lock, and two retires started together. The fixture receipt is written under the same rename the registry gets: `check` beside `fixtures` could read half a receipt and report the tree's receipt as invalid JSON, which is the tool's write blamed on the tree.
- **`verify` reproduced a bundle on a tree two releases past it.** The bundle's subject was the registry and the fixture receipt, and the version - the axis every `until` is compared with - was left out of it. A bundle cut at 1.5.0, then a manifest bumped to 1.7.0 past an `until` of 1.6.0, still printed `digests agree, report reproduced (0 finding(s))` while `check` on the same tree redded on `until 1.6.0 passed (at 1.7.0)`: a green receipt about a tree that no longer exists. The bundle now records where the version came from (`report.versionFrom`: `package.json` or `flag`), and `bundle-drift` refuses a bundle whose manifest-supplied version is no longer the tree's. A version asserted with `--version` is the caller's - a tag CI knows over a manifest that lags - so it is not compared, and `verify --version 1.5.0` re-judges the recorded question on purpose. The version axis is judged only when the registry bytes already agree, so a moved registry still names the registry.
- **`page` overwrote a hand-written page and printed `wrote`.** The guards named the registry, the manifest, the cache, a pipe, and a link that aliased another file; a plain `docs/index.md` was none of those, so `page --md docs/index.md` replaced the docs home with a generated table. The generated page names itself (`Generated by \`backstruct page\``), so the file carries the proof of who wrote it: a target that exists and does not name this tool is refused, `--force` takes it over when that is what you meant, and a page still replaces its own output without it. The name has to be in the head - under the page's own H1, or after the doctype in the HTML form, which now carries a comment there - because the first cut of the guard searched the whole file and would have overwritten this repo's own `docs/cli.md`, which quotes the header while explaining it. A guard that reads a mention is the defect it was written to catch.
- **An annotation with no comment was an annotation.** The scan asked whether the rule's marker appeared anywhere to the left of the token, so `const u = "https://example.test/x BACKSTRUCT: legacy-one"` - a URL in a string, no comment - satisfied `code: ["src/a.mjs"]` and `check` passed over an entry nothing in the code marked. The marker now has to be the last thing on the line before the token, with only the comment form's own decoration between them (the `*` of a `/**` block), which is what `docs/registry.md` already said in its first sentence. A `// BACKSTRUCT: id` trailing real code still counts, and so does a one-line `/** BACKSTRUCT: id */`; a continuation line of a block comment still does not, because the line scanner never saw the marker on it.

### Changed

- `docs/registry.md` and `SPEC.md` now say the marker leads the token rather than appearing somewhere before it - the old wording described the old code, and the old code is the defect. `SPEC.md` section 2 also said `fixtures` was a document field while the loader, the docs and the tests all treat it as an entry field; the loader was right, the sentence was wrong.
- `page` takes `--force`, documented in `docs/cli.md` beside `retire`'s.

## The sweep, and the gate that outlives a branch

`tests/mutation-sweep.sh` is green on this branch: **24 gates, each silenced by at least one test** (release-post 10, release-changelog 7, drift-commit 5, ...). The sweep is the repo's own instrument for the defect this round chased, so it is worth running before a merge rather than after.

One gate found by walking the lanes instead of the code, and left standing on purpose: `release-unreleased` refuses any entry in `[Unreleased]` while a dated version exists, and the battery runs `node bin/backstruct.mjs release` on every push - so a branch cannot carry pending changelog notes at all, and the first push of this PR went red on exactly that. The text moved to this file, and `docs/release-lanes.md` now says where it waits. Whether that rule should be relaxed (keep-a-changelog expects pending entries; the loss it guards against is a cut that swallows them) is a design call, not a bug fix, so it is reported rather than changed.
