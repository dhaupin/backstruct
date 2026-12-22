# Changelog

All notable changes to backstruct.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), [SemVer](https://semver.org/).

## [Unreleased]

## [1.0.3] - 2026-12-20

### Added

- **`verify <bundle>`.** `sha256sum -c SHA256SUMS` proves a bundle's bytes are the ones its manifest names. It cannot prove the report is what the tool says about the tree: a `report.json` edited to `ok: true` with its digests recomputed passes every hash check ever written, and so does a bundle whose finding was deleted before the sums were cut. `verify` judges the three things a digest cannot - the bundle's own arithmetic (digests, manifest against `SHA256SUMS`, manifest against report, `ok` against `findings[]`, every finding's `{gate, where, msg}` shape), its subject (the registry and receipt it copied must still be the tree's, or the honest answer is `bundle-drift`), and a second run (`check --today <the bundle's own day>` in a fresh process, compared finding for finding). It says *reproduced*, never *authentic*.
- `docs/recipes.md` recipe 8: judge an evidence bundle somebody sent you, with the laundered bundle's verbatim `sha256sum -c` pass and the `verify` refusal beside it.

### Fixed

- **A bundle whose verdict was laundered.** The attack is simple and it defeats the documented check: delete the finding from `report.json`, set `ok: true`, recompute the digests in `manifest.json` and `SHA256SUMS`, and `sha256sum -c` passes clean. Nothing in the tool looked at the bundle again after writing it. `verify` re-runs the audit, which is the only judge that can tell a consistent bundle from a true one. Eleven cases in `tests/tool.test.cjs` walk it: a fresh bundle reproduces, a failing tree reproduces its findings, a tree that moved under a fixed registry is `bundle-rerun`, a laundered verdict with every digest recomputed is `bundle-rerun`, a digest mismatch is `bundle-digest`, a stray file is `bundle-stray`, a verdict that disagrees with its own list is `bundle-report`, a tree with no registry is `bundle-drift`, a missing bundle is a usage refusal, a `--today` that would re-judge the bundle on another day is refused rather than silently ignored, a custom `--dir` is carried into the second run, and a report with no readable date is refused instead of being compared against today's clock.
- **A word after the bundle was dropped.** `verify` was missing from the CLI's positional table, so `verify out/audit extra` judged `out/audit` and discarded `extra` without a word - the one shape every other verb refuses with `unexpected argument`. `verify` now takes exactly one path, and a test compares the verb list against the arity table so a verb added later cannot inherit the hole.
- **A staging push cancelled the main docs deploy.** `docs-deploy.yml` used one `pages` concurrency group for every ref, and GitHub keeps only one pending run per group: pushing main and then staging (the normal promotion, and what `Sync staging to main` does by itself) cancelled main's run - the only ref whose deploy job publishes - so the site kept serving the previous commit while staging reported green. The group is per ref now.
- **`page --html package.json` overwrote the version manifest.** The registry was guarded ("a generated page cannot overwrite the ledger") and the manifest was not, so the command reported `wrote package.json` and left a tree whose every date reads "no version". The manifest is refused by name now, with the file untouched.
- **The walkthrough pointed the evidence bundle at the tool's own cache.** `docs/start.md` and `docs/recipes.md` showed `--evidence .backstruct/audit` and `.backstruct/evidence`, which the tool refuses since it stopped writing bundles into the fixture cache - the reader's first run of the documented command was a refusal. Nothing ran the docs' commands, so both shipped; `content.test.cjs` now parses every `backstruct <verb> --flag` line in the docs against the CLI's own help and refuses a flag it does not know or a write aimed at `.backstruct/`.
- **`trace` said "nobody wrote it down" about a decision it prints itself.** The search read the id, names, `why`, owner, approver, migration, code, proof, fixture and annotation - but not `decision`, `since`, `until` or `died`, so `trace acme/repo#412` (the ref the tombstone carries) and `trace 2.0.0` (what dies there) both answered "nothing knows". Those four fields are searched now.
- **A CRLF rewrite of `SHA256SUMS` read as nine defects.** Every line became malformed, so `verify` reported three malformed lines, three stray files and three manifest disagreements - nine findings for one cause, none of them naming it, all of them blaming a bundle whose digests were intact. One finding names the line endings now, and the digests and the manifest are still judged.
- **`plan` offered a decision that could not work.** For an entry whose `since` is ahead of the tree's version, the row said `early death needs --decision` - but `retire` refuses any death before the entry was carried, decision or not. The row names the real blocker now (`the tree is at 1.10.0, before since 2.0.0 - nothing can be retired before it was carried`), so `plan` and `retire` agree about the same tree.
- **A bundle from a tree with a renamed registry could never verify.** The bundle copies the registry as `back.json`, so the name it had was lost - and every finding's `where` begins with that name, so a tree at `--registry alt.json` cut a bundle whose second run reported `bundle-rerun: the second run found 1 finding(s), the bundle records 1` and pointed at the registry's name as the divergence. The report records `registry` now, the second run judges that file, and the drift guard compares it rather than `back.json`. Bundles cut before this field existed fall back to `back.json`.
- **A bundle could be written into the tool's own cache.** `check --evidence .backstruct/fixtures/audit` wrote a bundle inside the fixture cache, after which `fixtures` refused the whole directory (`holds audit - that is not a fixture cache`) until someone moved it - and a bundle in a cache directory is one git does not carry. `--evidence` refuses a path inside `.backstruct/` now, as `page` already did.
- **A `code` location listed twice passed as two files.** The gates are idempotent, so a repeated location judged clean while the record read as though the entry reached two places. The loader refuses a duplicate by name; a path and its `path:line` are different claims and both stay allowed.
- **Separation of duties was defeated by a capital letter.** `retire` compared `approver === owner` as strings, so `--approver @Dhaupin` approved an entry owned by `@dhaupin`: one GitHub account, two spellings, and the rule that exists so the person who decided is not the only person who agreed. Both sides are compared as handles now - case-insensitive, with or without the leading `@` - and the refusal names the owner.
- **`retire` wrote a ledger its own gate refused.** `retire --version 1.0.0` on an entry with `since: 1.2.0` wrote a tombstone dated before the entry was born, printed `tombstone written`, exited 0 - and the next `check` redded `back-tombstone: died 1.0.0 is before since 1.2.0`. The verb refuses that death now, before it writes, and names the two versions.
- **A directory standing in a bundle name was an internal error.** `check --evidence` unlinks the five names it owns before writing them, and a directory at `report.json` (or any of them) made `unlinkSync` throw EISDIR - "this is a bug in backstruct" for a stray directory. It is a named refusal now, and the fixture staging read only considers regular files when it looks for the artifact `npm pack` produced.
- **A directory where a page belongs was an internal error.** `back/index.md`, `docs/back.md` or the `--html` target being a directory threw EISDIR through the top-level handler - "this is a bug in backstruct" for a stray directory in the tree, on the verb whose whole job is writing three files. Each of the three writes now refuses by name with the errno and says a page is a file.
- **`drift` compared a version-shaped prefix, not the version.** The state doc's `version:` line was matched by `v?${SEMVER}` and the first match won, so `version: 1.2.0.1` was read as `1.2.0`: a stone that named a version the tree never had agreed with the tree. The line's whole token is the version now, and one that is not `x.y.z` is named as such; a trailing parenthetical and a leading `v` are still read as the version.
- **A directory where a post belongs was an internal error.** `release` matched `docs/discussions/announcing-v1.2.0/` by name and then read it as a file: EISDIR, reported as "this is a bug in backstruct" for a stray directory in the tree. It is `release-post: ... is not a regular file - an announcement is a file with frontmatter` now. A directory named `CHANGELOG.md` was reported as "no changelog", which sends the reader to write notes that are already there; it says it cannot read the changelog and why.
- **A required field could be a string of spaces.** `"why": " "` met the gate that says "a record with no reason is a rule nobody can evaluate" and rendered a blank cell on `/back`; the same for `what`, `owner`, `replace`, `decision`, `approver`, and the tombstone's fields. A blank string is refused at load now - an unset variable is not a record, the same law the flag parser already applied to `--why ""`. `null` is untouched: it is still how the schema says "nothing here".
- **A fixture receipt that was not a receipt crashed the reader.** `receipt.json` holding `5` or `null` reached `Object.hasOwn(undefined, ...)` and the run ended as "internal error - this is a bug in backstruct" for a file the tree broke; `[]` and `{}` were read as an empty receipt, which is the shape that lets the prune delete the artifacts beside them. All four are refused by name now, with what a receipt is and why it cannot be guessed at.
- **`verify` could not see a symlink, in either direction.** The bundle's file listing came from `walk`, which skips links: a bundle carrying `extra.txt -> /etc/hostname` verified as REPRODUCED, and one whose `back.json` was a link to the live tree verified as a copy of it. Both are `bundle-stray` now - a bundle carries the bytes, not a pointer to them.
- **`page` wrote through a link and onto the ledger.** The guard compared paths, and a write follows a symlink: `back/index.md -> ../back.json` replaced `back.json` with a markdown page and reported `wrote back/index.md`, exit 0. The default `back/index.md` was not guarded at all, and `--md`/`--html` naming one file through two links reported two writes. Every target is resolved to the file the write lands on now (a dangling link included), the registry and the tool cache are refused by that resolved path, and the default page is guarded like the two flags.
- **A proof could be the registry itself.** `proof: "back.json"` passed the gate - the file exists, and it exists for exactly as long as the entry does, so every entry that named it was green while nothing was exercised. A claim cannot be its own evidence; the finding says so, and it catches the symlink that points at the registry as well as the path that spells it.
- **A directory the scan could not read was read as an empty one.** `walk` answered an `EACCES` from `readdir` with an empty list, so a subtree nobody can enter contributed no files, no annotations, and no word: `check` printed PASS over a tree whose annotation sat behind a `chmod 000` directory. The rule that already refuses a glob matching no file does not catch this, because the rest of the tree matched. The directory is a finding now, named with its error (`cannot be read (EACCES), so nothing under it was scanned`), and a `code` location that is a directory says when it could not look everywhere.
- **`"scan": []` was a clean run over a tree nobody looked at.** A missing `scan` is refused ("without rules the tool is blind"), and an empty list was read as a registry with nothing to search: `check` returned PASS, exit 0, over a tree carrying annotations it never read. It is the same refusal now, naming the reason and what to do.
- **A tree with no readable version passed.** `check` took the `0.0.0` fallback at face value, so every `until` compared as "not yet" and a tree at 5.0.0 with a `package.json` that names no version (or names `banana`) came back green with no deadline judged. It is now a `back-dates` finding at `package.json`; `--version` supplies one, and a `date` project needs none. `plan`, `evidence` and `drift` already refused to invent a version - `check` was the exception, and the demo and every test fixture now name theirs.
- **`verify` re-judged a bundle at the wrong version.** The second run passed the bundle's date but not its version, so a bundle cut at `--version 2.0.0` on a tree whose manifest says `1.0.0` was re-judged at `1.0.0`, found less, and the difference was reported as the bundle's fault. The rerun now carries `--version <the bundle's own>`, and both the success line and any divergence name the tool version that cut the bundle when it differs from this one.

## [1.0.2] - 2026-12-20

The verbs were the last surface nothing walked. The content tests judge the docs and the gates judge this repo's registry, so `check`, `plan`, `trace`, `fixtures`, `retire`, `page`, `drift` and `release` were exercised by hand and never by CI - which is the shape of a silent pass: a refusal that stops refusing still exits 0.

### Added

- **The tool battery.** No test walked the verbs: `check`, `plan`, `trace`, `fixtures`, `retire`, `page`, `drift` and `release` were only ever exercised by hand. `tests/tool.test.cjs` (14 cases, run by `npm test`) builds a tree for each one and asserts the exit code *and* the message: a clean pass with `--json` `ok`, a missing `since` as a finding, a proof that does not exist, an unknown flag as a usage error rather than a quiet `check`, `--root ""` refused instead of judging the working directory, every `retire` refusal in order (no `--version` -> 2, approver is the owner -> 1, proof still runs -> 1) and the tombstone it writes when nothing blocks, a fixture materialized then tampered with then deleted (digest mismatch, then "is gone"), `page --md back.json` refused with the ledger byte-identical, `drift` on a missing stone, a stone with no commit and an unknown revision, and `release` refusing unreleased entries, a missing post and a `--version` that disagrees with the manifest. Mutation-tested: disabling the digest comparison fails the fixture case, and weakening the `--version` guard fails the retire case because the assertion names the flag, not just the exit code.

### Documented

- **Where the version comes from, and what a missing one means.** `--version`, then `<root>/package.json`, then none - and none reads as `0.0.0`, which keeps every `until` in the future. `check` is green in that tree because dueness is not its question, and `plan` says so out loud. `docs/cli.md` says it now, because "green because nothing was asked" is the reading a reader has to be told.

## [1.0.1] - 2026-12-21

The first patch, and every fix in it came from walking the tool's own surfaces instead of reading them. Ten runs came back clean without judging the tree, or wrote something the caller never named: a proof that was a link, a scan rule that reached no file, a plan printed over a registry the gates had just refused, a fixture spec that named a path on the machine, a JSON key stated twice, a page written outside the repo, a project name that rewrote the frontmatter, a tilde fence read as a claim, a flag the verb never took, an empty value read as the default, a symlink that walked a path out of the tree, a pipe where a file belongs, a glob that took the scan with it, and a message that named a native function. Nothing in SPEC 1's grammar changes; what changes is that the loader and the gates refuse the shapes that let a claim go unread.

### Fixed

- **A path inside the tree was a string, not a file.** A proof could be a symlink out of the tree: `evidence/x.json -> /etc/hostname` passed the lexical containment test, `check` printed PASS, and the entry carried evidence the tree does not have - the URL-in-proof lie in a different costume. `page --md docs/back.md` wrote *through* a link, so a tree shipping `docs/back.md -> ~/.bashrc` had its generated page written into that file at exit 0, and a dangling link was followed too, which creates the target. Every containment point - proof and `code` paths, `--md`, `--html`, `--evidence <dir>`, `fixtures --dir` - now resolves the path segment by segment, so the file a path lands on is what is judged. A link that stays inside the tree is still allowed.
- **A field named `toString` was reported as native code.** The unknown-field check read its "belongs" map with a plain lookup, so `"toString"` found the inherited member and the refusal read `back.json: toString function toString() { [native code] }`. The field was still refused - the message named nothing. `Object.hasOwn` now decides, and the fixture receipt is read the same way.
- **A globstar chain made the scan exponential.** `scan[0].glob` was compiled to one regex, and `**` is a nested repeat there: a rule forty `**` deep over a sixty-segment path never returned from `check`. The rule language is unchanged - a matcher settles each (rule segment, path segment) pair once, and agrees with the old regex on every pair of a 240-case matrix. 2,200 files still scan in 106ms.
- **A FIFO where the registry belongs hung the run with no output.** `readFileSync` on a pipe waits for a writer that never comes: `check` printed nothing and never returned, and `drift --state` did the same. The registry, a drift state, a fixture receipt and `package.json` are read through a check that the path is a regular file, and a pipe under a scan glob is an unreadable finding rather than a hang.
- **A proof could be a URL, and was then never checked.** `resolve` reads `https://host/proof.json` as the path `https:/host/proof.json`, which passes the containment test, and the gate skipped the existence check for anything with a scheme - so an entry could carry a link instead of a proof and pass with no evidence at all. SPEC 1 says a proof is a path inside the tree; the loader refuses a URL by name now, and the gate checks existence for every proof.
- **A scan rule that matched no file judged nothing.** The loader checked the glob's shape but only the tree can say whether anything is under it, so `src/**` after a move to `lib/` scanned nothing, found no annotations, and reported a clean tree. `back-code` now reports `glob "src/**" matched no file in this tree - a rule that matches nothing is a scan that never happens`.
- **`plan` threw away the findings it had already computed.** It runs the gates to compare dates and then printed a plan as if the registry were sound, so a row whose proof path was a typo looked retirable. The headline names the finding count, and `plan --json` carries `findings`.
- **A fixture spec could be a URL or any path on the machine.** `npm pack` and `pip download` both accept one, so `spec: "file:///etc/passwd"`, `"/etc"` or `"../.."` made the tool read and digest a file the tree never named. A spec is a package (`name`, `name@version`, `@scope/name@version`, `name==1.0`) or a `./`-relative artifact the tree carries.
- **A key stated twice was silently last-wins.** `{"until": "2.0.0", "until": "9.9.9"}` showed two claims and handed the tool one: the diff a reviewer approved was not the registry that ran. The loader walks the raw text and refuses the second key, escaped spellings included, and the same key in two sibling objects is still legal.
- **`page --md ../back.md` wrote outside the tree and reported success.** The page that belongs to the repo landed beside it, the docs never updated, and nothing said so. `--md` and `--html` must resolve inside `--root`.
- **A newline in `project` rewrote the page frontmatter.** The name is rendered into `docs/back.md`'s frontmatter, where `acme\n---\ntitle: pwned` closed the block and opened a key of its own. The loader refuses a control character in the project name.
- **`~~~` fences were scanned as claims.** Only a backtick fence toggled the example state, so a docs page that taught the annotation with a tilde fence produced a `has no entry` finding, and a backtick block inside a tilde block closed the outer fence. Both spellings count now, and a fence is closed only by its own marker.
- **An empty flag value read as the default.** `--root ""` - a shell variable that was never set - resolved to the working directory and judged a tree nobody named, at exit 0; `--approver ""` recorded no approver while the caller believed they had signed; `page --md ""` reported the page rendered and wrote no file. An empty value is now a usage error, spelled out: `--root needs a value, and "" is not one - an empty value is an unset variable, not a request`.
- **A flag the verb does not take was a silent no-op.** The parser refused a flag the tool does not know (`--evidance`), but `check --state drift.json` printed PASS over a state it never compared, `plan --evidence out` wrote no bundle, and `trace --md out.md` rendered nothing. For a caller that reads the exit code, that is a green run that never judged what it was asked to judge. One table now says what each verb reads; a mismatch exits 2 naming the verb that does read it (`check does not take --state; drift reads it`). `--version` (the tree's version said out loud) and `--dir` (the fixture receipts `check` reads) stay shared.

### Changed

- Three shell-owned docs pages carried `version: 1.0.0` in their frontmatter, and the FRONTMATTER gate compares that field with the tree, so every release would have meant editing pages the shell owns. `docs/connectors.md`, `docs/release-lanes.md` and `docs/theme.md` drop the field: it is not one of the four a page must carry, and nothing renders it.
- `plan --json` is `{ ok, findings[], entries[] }`. `ok` still means "the verb ran" - a plan is useful while a registry is mid-repair - so the findings are what say whether the rows can be trusted.

## [1.0.0] - 2026-12-21

The contract, frozen. 0.9.0 was the first version on the registry; 1.0.0 is the first whose cut can be proved, because the tree now owns a publish lane that publishes over OIDC trusted publishing - no token exists anywhere - attaches the tarball it packed to the release, and then verifies what the registry actually serves. SPEC 1 does not change in this release, which is the point of the number: a `back.json` written against 0.9.0 is read here without a change.

### Added

- **The publish lane, and the provenance that goes with it.** `release.publishers: ['npm']` in `site.config.js` renders `.github/workflows/publish.yml`, a three-job ladder: `publish` runs npm Trusted Publishing with `--provenance`, refuses a tag that disagrees with the packaged version before anything ships, skips a version the registry already has, and derives the dist-tag from the version so a prerelease never lands on `latest`; `release` cuts the GH release from the tag, takes its notes from this changelog's own section, and attaches the tarball the publish job packed; `verify` proves the served tarball's sha512 against the registry's integrity metadata and the release against the tag's commit. The lane is `workflow_dispatch`-only until the tag trigger is declared, so nothing cuts by accident.
- **A page that shows the whole life of an entry.** `docs/start.md` takes one flag from its record to its tombstone - the deadline that passes, the `back-dates` refusal that catches it, `retire` refusing while the proof still exists, the tombstone it writes with `retiredBy` and a separate `approver`, and the evidence bundle. Every command's output on the page was captured from a real run against a two-file project, not written from memory. The root README gains the record itself (it described the format without ever showing one) and points a first-time reader at that page.
- The install copy names the published package. `README.md`, the adoption guide and the docs home told a reader to clone because the package was not on the registry yet; they name `backstruct` on npm now and keep the clone as the no-install path.
- **A relation lane, as a pack rather than a dependency.** `packs/public/backstruct-relations/` is a [tresridge](https://github.com/dhaupin/tresridge) pack (packstruct v1) that lints the law a registry implies but `check` does not run, because `check` judges one record against the tree and never compares two records: `backstruct/proof-shared` and `backstruct/decision-shared` warn when one proof or one decision is made to stand for two records, and `backstruct/replace-equals-what` and `backstruct/deprecated-before-since` refuse a rename to itself and a deprecation that predates the arrival of the thing it deprecates. SPEC 1 orders `since` before `until` and `deprecatedIn` no later than `until` and says nothing about `deprecatedIn` against `since`, so the last one is host law and stays in the pack. `npm run lint:relations` projects `back.json` into the record tree tresridge reads (derived per run, never committed) and lints it with the pack; `test.yml` runs the pack's armed coverage first so a rule that stopped matching cannot pass as a clean registry. tresridge is an exact devDependency for the lane only - `dependencies` is still empty and nothing in `bin/` imports it.

### Changed

- The shell is current with the installed coreforge (1.9.0). `docs/connectors.md`, `docs/release-lanes.md` and `docs/theme.md` carried `version: 0.2.5` in their frontmatter while the site was 0.9.0; nothing reads that field and no gate checks it, which is why it drifted unopposed. Filed upstream as coreforge#384.
- `web/package.json` and both lockfiles move with the root manifest, so the version census sees one number.

### Fixed

- Four worked examples cited `dhaupin/coreforge#412` and `dhaupin/backstruct#412` as a retirement `decision`, and neither issue exists. A decision is a receipt, so the example reads `your-org/your-repo#412`: the shape a reader copies, with nothing behind it to 404.

## [0.9.0] - 2026-12-20

The first version meant to be installed. 0.1.0 through 0.2.8 were built and tested in place, and every fix in them is in this release; the entries below are the record of how it got here. What follows is what changed after 0.2.8, in the rounds that closed the gap between "passes its own gates" and "safe to hand to someone who will not read the source".

### Changed

- **SPEC corrections, so the contract matches the executable.** SPEC 1 said `fixtures` "runs the proofs" and that the receipt records "the proof id, the input shape, the result, the timestamp". The tool materializes the old version and records the artifact, its sha256 and the date; it never executes the proof. Section 7.2 now says that, section 7.3 records "the proof it named" rather than a proof run, and section 2 says a `proof` or `code` path must be inside the tree.
- `-h` is `--help`. The flag a person types first was the one flag the tool refused, and the refusal arrived as an unknown-verb error. The help text also names the docs and says what a bare invocation does: it runs `check`.
- `--help` was missing three flags the tool takes. `--root` and `--help` itself were absent from the flags list (both are in `docs/cli.md`'s table), and `--html` was documented in the table but never listed, while its sibling `--md` was. All three are listed, and a test now compares the flag names in `--help` with the flag names in the table so the two cannot drift apart again.
- `why` is required, which the docs already said it was. `docs/registry.md` marks the field "yes" and the tool's own thesis is "an owner, a reason, a proof, and a date", but nothing read it: an entry with `why: null` passed every gate and rendered as a `-` in the `why` column of `/back`. The loader refuses it now, beside `what` and `owner` - a record with no reason is a rule nobody can evaluate.
- An unknown field in the registry is refused by name, with the field it probably meant. `unitl`, a misspelled `fixtures`, a `userFacin`, or a `died` on a live entry was silently ignored: the claim vanished and the entry still looked checked, which is the failure the tool already refuses for flags. The refusal names the record (`entries[0] (profile-flag)`) and the field (`did you mean "until"?`), and says which record a misplaced field belongs to (`died belongs to a tombstone, not an entry - retire writes it`). A field with no near miss is refused without a guess.
- `--root` must be a directory that exists. A root that pointed at a file walked to nothing, and nothing is a clean tree, so a typo in a CI variable read as PASS. A `--registry` that is a directory says so in one sentence instead of printing `EISDIR`.
- `plan` lists every reason `retire` would refuse, not just the first it noticed: no `replace`, a proof that still runs, and an early death with no `decision`; a row that is only waiting on its date says `not due yet`. It used to report `blocked: null` - retirable now - for an entry `retire` refused on the next command.
- A `code` location that is a symlink is reported as one. The scan does not follow links, so the annotation behind one is invisible; saying "no annotation here" sent you looking for something that was there.
- `--today` must be a day the calendar has. The flag was shape-checked (`YYYY-MM-DD`) and a registry date was calendar-checked, so `--today 2026-02-30` was accepted and moved the anti-graveyard boundary by a day or two - a date the tool would refuse inside `back.json`.
- `trace` can be asked about the names most likely to be in a registry. A legacy name that begins with `--` is a flag to the parser, so `trace --preset` was an unknown-flag refusal - the tool's own example registry carries a flag alias, and that was the one name `trace` could not be asked about. The separator (`trace -- --preset`) was already honoured; the refusal names it now, and the CLI page says so.
- `page`, `fixtures` and the evidence bundle refuse a path that is a file where a directory belongs, by name and exit 2. They used to surface it as `internal error: ENOTDIR ... this is a bug in backstruct`, which it is not.

### Fixed

- Four worked examples cited `dhaupin/coreforge#412` and `dhaupin/backstruct#412` as a retirement `decision`, and neither issue exists. A decision is a receipt, so the example now reads `your-org/your-repo#412`: the shape a reader copies, with nothing that resolves to a 404.
- A `scan` glob under `node_modules`, `.git` or `.backstruct` was accepted and matched nothing, because the scan never enters those directories. It is the same dead rule the empty-segment and `**` checks already refuse, one directory over: the loader names the directory now.
- The `check` receipt said "every entry has a date, a code claim, and a proof", and `docs/registry.md` marked `code` as required. SPEC section 2 does not require it (only a `shim` does), so an entry that named no location passed while the receipt claimed a code claim it did not have. The table says what the SPEC says, and the receipt says what is true either way: every entry has a date and a proof, and every code claim matches the tree.
- The scan walked the tool's own cache. `.backstruct/` was not skipped the way `node_modules` and `.git` are, so a broad rule read the materialized fixtures - frozen copies of old code, whose annotations are history rather than claims in this tree - and could report them as undeclared. Reachable now that a trailing `**` matches files.
- Two scan rules that match the same file made one annotation into two, so the same finding printed twice and the count said two problems where there was one. The scan de-duplicates an annotation by its id and line.
- `"entries": null` was read as an empty list. The default filled any falsy value, so a registry a generator wrote with `null` for "no entries" loaded, enforced nothing, and reported every annotation in the tree as undeclared - a clean run that means nothing, which is the one outcome the loader exists to prevent. An omitted list is still an empty one; a list that is present and not a list is refused.
- `plan` never named the early death a date project would meet: the comparison was made with the semver reader, so a date still ahead read as "not due" while `retire` refused it for want of a `decision`. A date project is due against today, so the row says `early death needs --decision (due <date>)` like the semver case. A row with no `until`, or an `until` the scheme cannot read, says that instead.
- `page --md back.json` (or `--html back.json`) overwrote the registry with the generated page and exited 0 - the ledger is the only copy, so that was the worst typo the tool allowed. A generated page refuses the registry and anything inside `.backstruct/` now, and `--md` and `--html` naming the same file is refused too.
- A scan glob that ended in `**` matched nothing. `lib/**` compiled to `^lib/(?:[^/]+/)*$`, which no path satisfies, so the rule read zero files and `check` reported a clean tree - the exact failure the glob grammar exists to prevent. A trailing `**` matches the files under it now, and a glob with an empty segment (a trailing or doubled slash) is refused, as SPEC section 4 already said it should be.
- `trace` answered "nobody wrote it down" for a query that only missed on case, and it could not find a record by the person who owns it. It searches `owner`, `retiredBy`, `approver` and `migration` now, and a case-mismatched query names the records it would have matched instead of claiming the record does not exist.
- A registry value could become a link on the generated `/back` page: `what: "[x](javascript:alert(1))"` was written verbatim into the markdown table, and kramdown or GitHub render that as a link. Markdown cells escape brackets now, the way they already escaped pipes; the HTML renderer escaped the value for HTML and was never at risk.
- An empty `back.json` reported `is not valid JSON (Unexpected end of JSON input)`. It says the file is empty, and what a registry names.
- `plan` called a row an early death when the tree named no version at all: a tree with no `package.json` reads as `0.0.0` for the date comparison, which is not the tree saying it is at `0.0.0`. The row says the version is missing instead of claiming one nobody named.
- A registry that named no `untilScheme` was silently read as `semver`. The two schemes parse the same string differently, so a calendar-date project that forgot the field had every date read by a rule it never chose - and an empty registry passed without the question being asked. The loader refuses it now, the way it refuses an unknown scheme; an omitted `entries` or `tombstones` still reads as an empty list, which has one reading.
- The loader printed `spec 1 is not SPEC 1` for `spec: "1"` and `spec undefined is not SPEC 1` for a registry with no `spec` at all. The value is quoted, and a missing one is named.
- A `code` location under `node_modules/` or `.git/` reported "no annotation in ...", although the annotation was there: the scan refuses to enter either directory, so the annotation is invisible. The finding says that now, the way the symlink case already did.
- A `rename` whose `what` or `replace` left the tree passed every gate: SPEC 1 section 3 says both are tree-relative paths, and `what: "/etc/passwd"` was rendered on the `/back` page as if it were a place in the repo. The loader refuses it now. The `artifact` row's `what` is a name, not a path - the shipped coreforge registry names "the 1.4-1.9 upgrade matrix" - so the SPEC and `docs/registry.md` say that instead of "the frozen fixture path".
- `release` ignored `--version`, which `docs/cli.md` and `--help` both name for it: the version came from `package.json` only, so `release --version 0.9.0` in CI checked the manifest's version and said nothing about the flag. The flag names the version being released now, a disagreement between the flag and the manifest is a finding, and a `--version` that is not a version is usage.
- A prerelease announcement stood in for the release: the post for `v0.9.0` was satisfied by `v0.9.0-rc.1.md`, because the version token only refused a following digit. A post named for a prerelease is a post for a different version.
- The README said `fixtures` runs the proofs (it materializes and digests them; the gate checks the proof file, nothing executes it), that `retire` removes the shim (it removes the entry and tells you to leave the tombstone comment and the stub), and that every entry names a replacement (a `key` move may record `null`). It also listed six of the seven kinds, left `fixtures` out of the verb list while counting it, and sent the reader to `npm i -g backstruct` for a package that is not published yet.
- `plan` contradicted itself on one screen. A row was labelled `RETIRE` whenever nothing blocked it, while the headline counted only rows that were also due - so an entry with a recorded decision, no proof and a date in the future printed `RETIRE` under `0 retirable now, 1 carried`. A row is `RETIRE` only when both are true, and a carried row that is waiting on its date says `not due yet` instead of saying nothing.
- `fixtures --dir <somewhere else>` **deleted everything in that directory**. The prune removes every entry the receipt does not account for, so `fixtures --dir .` erased `back.json`, `package.json` and every source file in the tree and left a `receipt.json` behind. The cache may only hold what `fixtures` writes - the receipt and one `<id>--<registry>--<spec>` directory per fixture - and a directory holding anything else is refused with exit 2 before the prune runs, the same rule `--evidence` already had.
- A `proof` or a `code` path that left the tree passed: `proof: "../x"` made `check` report PASS because `existsSync` found a file outside the tree, and a `code` path outside it could never carry an annotation the scan would see. The loader refuses both now.
- A receipt naming a file outside its own cache is refused: the prune would otherwise act on a directory it cannot account for.
- A failed fixture run left its empty `<id>--...staging` directory behind on three of the four failure paths.
- `relOf(<root>)` was the empty string, so a message about the root itself read `backstruct:  holds back.json, ...`.
- A fixture that could not be materialized reported npm's stack frame instead of its sentence: the offline message was `cannot materialize npm:left-pad@1.3.0 - at ClientRequest.<anonymous> (/usr/local/lib/node_modules/npm/...)`. It is the registry's own line now (`FetchError: request to ... failed, reason: connect ECONNREFUSED ...`), and a missing binary reads `npm is not on PATH` instead of `spawnSync npm ENOENT`.
- A `fixtures` finding named its record `old-pkg` where every other finding names it `back.json:old-pkg`, so a consumer joining findings by `where` missed them.
- `drift` called a stone from a sibling branch "agrees with". The count came from `git rev-list --count <stone>..HEAD`, which counts the commits HEAD has that the stone does not - and on a diverged branch that is a small number under the default `--max-behind`, so a state doc describing a different line of history passed. A stone's commit must now be an ancestor of HEAD; one that is not is a finding that says it describes a different line of history.
- `drift` said "the tree is at 0.0.0" for a tree with no `package.json`, and the evidence bundle wrote the same invented version into `report.json` and `manifest.json`. Both say there is no version now - `drift` in a sentence that names the two ways to supply one, the bundle as `null`.
- `drift` in a shallow clone called a commit "not in this tree's history" when the clone had simply not fetched it. The finding names the shallow clone and what to do about it.
- A tombstone date the scheme cannot parse was skipped instead of refused. `back-tombstone` read `died` in the project's scheme and then guarded both order checks with `inScheme`, so a tombstone carrying `until: "banana"` - which `retire` writes from the entry it removed - looked dated and judged nothing: `back-order` never compared it, and `check` passed. The SPEC already said an unparseable date is a finding "not a date that compares as long ago"; it is one now, for `since` and `until` as well as `died`.
- `retire` re-indented the whole registry. The write used a fixed two spaces, so a `back.json` indented with four - or with tabs - came back reformatted from the first line, and the two records that changed were buried in a whole-file diff nobody reviews. The file keeps the indent it already uses.
 `release` and `drift` truncated `1.0.0-rc.1` to `1.0.0`, so a tree at a candidate could not have a matching changelog heading, announcement, or stone. One version pattern, prerelease and build metadata included, everywhere a version is read.
- `retire` keeps the `decision` the entry already recorded. It asked for `--decision` and wrote only what the flag carried, so retiring an entry that had already argued for its own death produced a tombstone with `decision: null` and spliced the entry out - the justification was lost at the moment it mattered most.
- `release` refuses a manifest with no version. `undefined === undefined` made the comparison pass, and the verb printed `undefined has a dated changelog entry and an announcement` with exit 0: a release gate that passed on the one tree it could not check.
- `back-target` refuses a `replace` that names the entry's own id. A replacement new work can use instead is by definition something else.
- `back-tombstone` refuses a `died` that is before the tombstone's `since`. An entry could not die before its own `until` without a `decision`, and a tombstone could be dated before the thing it records was carried - the same impossible life, uncaught, in the form that is meant to be the permanent record.
- A corrupt fixture receipt deleted the artifacts it was the evidence for. `receipt.json` was read with a bare `try`/`catch` that returned an empty receipt, and the prune deletes every directory the receipt does not account for - so one truncated file (a crash mid-write, a merge conflict) turned `fixtures` into a delete of every materialized tarball, a rewrite of the receipt as empty, exit 0, and no message. A missing receipt is still a first run; an unreadable one is a refusal that names the file and touches nothing.
- A failed fixture said `no output`. `npm pack --silent` suppresses npm's diagnosis along with its progress, so a package that is not on the registry exited 1 with empty stdout and stderr and the gate named no cause. `--loglevel=error` keeps the reason in, and the message picks npm's sentence (`404 Not Found`, `notarget No matching version`, `Could not read package.json`) rather than the last line, which is the path to npm's log.
- `SHA256SUMS` covers `manifest.json`. The manifest carries a digest for every file it lists and cannot carry its own, so the one document that makes the bundle's claim was the one document `sha256sum -c` did not check: rewriting its `version` or `generatedAt` left the bundle verifying clean, and the manifest is what a reader trusts for the digests in the first place. Its digest is in `SHA256SUMS` now, and a test asserts the file lists every name in the bundle but itself. `docs/evidence.md` and `docs/cli.md` say what the digest covers.
- `retire` answered a typo with the wrong question. `retire typo-id` asked for `--version` before it looked the id up, so the sequence was: add the version, then learn there is no such entry. The operand is checked first now; both refusals are still exit 2.

### Docs

- The scan treats a fenced block and an inline code span on a markdown page as examples, not claims, so the page that teaches the annotation can show one - that rule was in the code and in a test, and in neither the SPEC nor the registry page. A real claim on a page sits outside both, as an HTML comment, and the SPEC section 4 and `docs/registry.md` say so now.
- `replace: null` read as a state a record can end in. It is a state a live entry can carry, but a tombstone has to answer "what do I use instead": `retire` asks for a replacement first, and the gate refuses a tombstone without one. The SPEC and `docs/registry.md` say that now, in the field's own row.
- `back-order` was described on four surfaces as two rules, and the tool has one. The SPEC, `docs/what.md` and the landing's gate list all said it also catches "a version bump that deletes an entry with no history record" - a changelog reader the code never had, right down to a `CHANGELOG.md:30` message shape for a finding nothing emitted. The gate's one rule is a tombstone that died before its `until` with no `decision`, which is what `docs/gates.md` always said; the SPEC row, the shared page and the landing say it now.
- Five surfaces said a tombstone "has no `until`, because it is already dead". `retire` writes the entry's `since` and `until` into every tombstone it leaves - that is what `back-order` compares `died` against - and the repo's own tombstone carries both. The SPEC's section 7.8 example and rule, `docs/evidence.md`, `docs/registry.md` and the shared page now say what a tombstone keeps and why: the dates the entry claimed when it died, read in the scheme like every other date, not a deadline.
- The SPEC's gate table named a line number in `back.json` for five of the seven gates (`back.json:12 profile-flag: ...`), which the SPEC's own rule about naming a place does not allow and the tool has never printed: a registry finding names the entry id, because a line number moves whenever an entry above it changes and the id does not. The shapes are the ones the tool prints now, the rule says which place each half names, and a test compares the gate ids in the SPEC table, the gates page and the code that emits them, so a gate cannot exist in one and not the others.
- Two tables on the docs site were rendered wrong, and nothing could see it. A paragraph sat in the middle of the `--flag` table in `cli.md` and of the receipt-gate table in `gates.md`, so kramdown read every row after it as a second table and promoted the first data row to its header: half the flags and half the receipt gates were listed under a heading that said `--state` or `drift-version`. The paragraphs moved below their tables, and a test now reads every `docs/*.md` and refuses a table with no header row.
- `--version` was documented for `retire` and `drift` only. `check` and `release` read it too - it is the version the tree is at, the one a gate compares a date against - so the flag CI needs most was the one the table did not describe. The help text says all three meanings now: the version this tree is at, the version that removes an entry, and with no value the tool's own.
- The docs nav names every page the site builds. Four pages shipped and were reachable only by typing the URL - the coreforge CLI, the publish and release lanes, connectors, and the theme - while the nav still carried its starter comment ("replace this starter nav with your own groups as your pages land"). They sit under "The shell it rides" now. No gate could see this: a missing link is not a broken one, and `check-nav` asks whether a nav entry resolves, not whether a page is named.
- The SPEC, `docs/registry.md` and the landing copy said one annotation may cover a contiguous block and that the block's last line is a `code` location. A line scanner cannot see where a block ends, so that was a promise `check` never kept - listing the last line was a finding. All three say what the scan does now, including that it does not follow symlinks and does not enter `node_modules` or `.git`.
- The README gained the install line a first published version needs, lost a demo path that only existed after you had installed the package, and lost a claim about this repo's registry that stopped being true when its last entry was retired.

## [0.2.8] - 2026-12-20

### Fixed

- One fixture directory per fixture, not per registry. Two versions of one package in the same entry wrote into one directory, and the digest recorded for the second was whichever tarball the directory listing ended with - so the receipt could name the wrong artifact. The directory is `<id>--<registry>--<spec>` now.
- A failed re-run no longer wipes the artifact it could not replace. The download lands in `<dir>.staging` and is moved into place only on success, so an offline tree keeps the proof it already has. A receipt for a fixture nobody declares any more is dropped, along with its directory, so the cache is exactly the receipt and `fixtures` reports what it holds rather than what it once held.

## [0.2.7] - 2026-12-20

### Fixed

- `scan[].comment` is read. The field was documented - "the comment form is the scan rule's business" - and never used: the scan matched `BACKSTRUCT:` anywhere on a line, so a rule could declare `#` for Python and still find the token inside a string literal. The marker is required now (a rule that does not say where a claim lives cannot tell a comment from a string) and enforced: it must appear before the token on the line.
- A field the tool renders must be a string. `proof` as an object reached `.split()` and surfaced as an internal error - the one thing this tool promises never to do with a bad registry. `what`, `why`, `owner` and `replace` accepted numbers and objects, which render as `[object Object]` on `/back` and in `trace --json`. The loader refuses a non-string in every field it renders, with `null` still meaning "nothing here" for a key move's `replace`.
- `code` must be an array of locations, not an array of anything: `code: [5]` passed the old shape check. `resolves` and `userFacing` must be booleans - `resolves: "yes"` is not a claim about silence.

## [0.2.6] - 2026-12-20

### Changed

- One gate id for the evidence of a claim. `back-fixture` was an eighth gate that no surface documented - every page says "seven" - and it broke a rule the docs already stated: a kind's own field is enforced by the gate that owns the subject, not by a gate of its own. The fixture checks (no receipt, a missing artifact, bytes that no longer match the digest) report under `back-proof` now, so `--json` consumers see one gate id instead of two. The messages are unchanged.
- `page` shows the sentence, not only the row: the carried table gains `why`, the tombstone table gains `decision`, on the markdown and the HTML surface alike. `/back` called itself the human face of the registry while hiding the two fields written for a human.
- `--json` is one object with `ok` on every verb. `plan` and `trace` printed a bare array, so a consumer had to branch on the shape before it could branch on the result; they print `{ ok, entries }` and `{ ok, matches }`.
- `--json` renders the same data the human output does, no less. `fixtures` printed one line per materialized artifact and dropped them from the JSON - `materialized` now carries `{ id, registry, spec, file, sha256 }` - and `check --evidence` wrote a bundle without naming it in the report, which now carries `evidence`.

### Added

- A test that the gate ids the code can emit are exactly the seven `docs/gates.md` documents, checked in both directions - the test that would have caught the eighth gate the day it shipped.
- A test that every verb's `--json` is one object with `ok`, and that `fixtures` and `check --evidence` carry what they produced.
- The `--json` shape of every verb, documented in `docs/cli.md`. The contract was in the SPEC and in the source, and nowhere a consumer would look.

## [0.2.5] - 2026-12-20

### Fixed

- A `code` location written as `path:line` is checked at that line. The line was accepted and ignored, so `lib/a.mjs:9` passed with the annotation on line 1 - the record claimed a precision it did not have. When the annotation is elsewhere in the file the finding names where it actually is.
- A directory is not a proof. `proof: "lib"` passed because the directory exists, which makes any folder a runnable check. A directory proof now needs an `index.md` - a page is something you can read, a folder is not.

## [0.2.4] - 2026-12-20

### Fixed

- Every version-shaped field is read, not only `until`. `since` was neither required nor parsed, `deprecatedIn` and a `data` move's `from`/`to` were unchecked, and a tombstone's `died` was never read, so `since: "soon"` passed a clean run. Each is now a `back-dates` (or `back-tombstone`) finding in the project's own scheme.
- A value the scheme cannot parse no longer compares as `0.0.0`. The old fallback made an unreadable `until` look like a deadline long past and an unreadable `since` look like it had not started - silently, in both directions. `cmp` returns `null`, and a comparison that cannot be made is never reported as one that says "equal".
- The order of a record is checked: `since` before `until`, and `deprecatedIn` no later than `until`. An entry that dies in the version it was born is not a deprecation, and a warning that starts after the thing is gone is not a warning.
- A date has to exist on the calendar. `2026-02-30` and `2026-13-45` were accepted because the check was a regex; `2024-02-29` still is.
- A prerelease has not reached its release: `1.0.0-rc.1` no longer counts as due at `until: 1.0.0`. Build metadata (`2.0.0+build.5`) is valid semver and is now read rather than refused.
- A glob the engine cannot read is refused instead of silently matching nothing. `?`, `[a-z]`, `{a,b}`, `!` and `..` are read as literals by the two-character grammar, so a rule using them scanned nothing and the run looked clean. The grammar is now stated where it is enforced.
- `project` is required (the page printed `undefined`), `scan` is required (a registry without rules reported a clean tree while seeing no annotations), and `fixtures` must be an array of `{ registry, spec }` (a wrong type reached the iteration and came out as an internal error).
- A tombstone has to name what died: `what` and a readable `died` are now findings under `back-tombstone`.
- A post that quotes its version - `version: "0.2.4"` - or comments it was reported as naming no version, so a correctly announced release failed. YAML quoting is normal and is read now.
- `--evidence` pointed at a file printed `PASS` and then `internal error: EEXIST ... this is a bug in backstruct`. It is a usage error, named before any verdict, and the bundle is written before the verdict is printed so a PASS always has its evidence next to it.
- `trace` no longer returns every annotated entry for any needle: an annotation matches when the needle names its location. That was a regression introduced in 0.2.3.
- A fixture registry the tool does not know (`cargo`) said "no receipt - run backstruct fixtures", which cannot work. It names the registries that exist.

## [0.2.3] - 2026-12-20

### Added

- `trace` searches what the verb promised: the id, the old and new name, the reason, every `code` location, the `proof`, every fixture spec, and the `file:line` an annotation sits on. Each hit says which of those matched, so `trace lib/impl.mjs` and `trace tests/old.test.cjs` answer instead of reporting that nobody wrote it down.
- `--version` with no value prints the tool's own version and exits 0, read from the installed package rather than from the tree being pointed at. With a value it is still the version that removes an entry.
- The audit bundle's `manifest.json` names the tool and version that wrote it, so a bundle from an older run is distinguishable from a fresh one.

### Changed

- `page` renders registry text as text on both surfaces. A `what` containing `|` no longer breaks the markdown table, and a `what` containing markup no longer runs on the generated page: the HTML is escaped, and the markdown escapes tags and entities too, because kramdown passes raw HTML through.
- A scanned file that cannot be read is a `back-code` finding instead of a crash or a silent skip.
- `drift` says the environment is missing git, or that `--root` is not a repository, instead of reporting the revision as unknown. Exit 2, because nothing about the tree is wrong.
- `fixtures` refuses a `spec` shaped like a flag (`--registry=...`) and passes the spec to `npm pack` after `--`, so a registry entry can never become an argument.
- `retire` writes through a symlinked registry instead of replacing the link with a regular file.
- Any unexpected internal error exits 2 with one sentence and a report link, never a stack trace; `BACKSTRUCT_DEBUG=1` restores the stack.
- `prepublishOnly` runs the tests and `sync:check`, so the battery rides every `npm publish` instead of being remembered.
- `fixtures` does not inherit an ambient `npm_config_dry_run`: a publish dry run exported to lifecycle scripts turned materialization into a silent no-op, and `npm publish --dry-run` failed its own battery.

## [0.2.2] - 2026-12-20

### Added

- The loader enforces SPEC 1 section 2 before any gate runs, and refuses what it cannot check (exit 2, naming the record): a registry that is not an object, `entries`/`tombstones` that are not arrays, a `scan` rule with no `glob`, an `untilScheme` that is neither `semver` nor `date`, an id outside `^[a-z][a-z0-9-]{2,40}$`, a duplicate id, a `kind` outside the seven, or an entry with no `what` or `owner`. An id outside the pattern was the quiet one: no annotation could ever match it, so the entry sat in the registry looking healthy and enforcing nothing.
- Each kind's own field is a finding now, under the gate that owns the subject: `deprecatedIn` on a `surface` and `from`/`to` on a `data` move (`back-dates`), `migration` on a `key` (`back-proof`), `code` on a `shim` (`back-code`), `replace` on a `rename` (`back-target`), `resolves` on an `alias` (`back-silent-alias`).
- `userFacing: true` marks a value-shaped name that may resolve - a preset, a config value - so the alias rule reads a claim instead of guessing from whether `what` starts with `-`.
- `retire` writes `since` and `until` into the tombstone, which is what `back-order` has always wanted to read: an early death is now judgeable after the entry is gone.
- A refusal under `--json` is `{"ok":false,"error":{"message","code"}}` on stdout with nothing on stderr, so a CI job can branch on the number and show the sentence.
- `release` reads the announcement post's `version:` frontmatter, and matches `v0.2.1` as a whole token rather than as a prefix of `v0.2.10`.

### Changed

- An unknown flag is usage (2), never ignored: `--evidance out` used to run `check` and report a clean tree nobody audited. `--flag=value` works, and the verb may sit anywhere among the flags (`--root . check` used to make `.` the verb).
- A flag with no value is usage with a sentence, not a `TypeError` stack trace.
- `page --md` and `page --html` resolve against `--root` like every other path, instead of against the caller's directory.
- `check --evidence` refuses a directory holding anything but the five names the bundle owns, and clears its own names first, so a second run cannot leave a receipt the manifest does not list.
- `retire --version` must be dated in the project's own scheme, and dying before the entry's `until` needs `--decision`.
- `retire` writes the registry to a temp file and renames it, so a crash mid-write cannot truncate the ledger.

### Fixed

- `--today` validation crashed: it called `isDate` before that const existed.
- `drift` threw a stack trace when the state document did not exist, and accepted `--max-behind lots` as `NaN`.
- The annotation walk read symlinked directories as files and crashed on them.
- A registry saved with a byte-order mark was refused as invalid JSON; a BOM is an editor's signature, not part of the registry.
- The SPEC said `retire` deletes the shim. It never did, and it should not: it removes the entry and writes the tombstone, and the tree cannot quietly keep the shim because a live annotation on a retired id is a `back-code` finding. The SPEC says that now.
- `trace` printed `undefined` for a tombstone that carried no `what`.
- The coreforge example registry was not conformant with its own spec: `tree-1.5-1.7` broke the id pattern, and two `key` entries named no `migration`. The demo's `surface` had no `deprecatedIn`.

## [0.2.1] - 2026-12-20

### Added

- `examples/demo/` is a tree that passes: one entry, the code that carries it, and a proof that runs, small enough to read in a minute. `npx backstruct check --root node_modules/backstruct/examples/demo` works on a fresh install, and its README shows the retire loop closing - the second `check` fails because the annotation still says `BACKSTRUCT:`.
- `package.json` says where the package lives: `repository`, `homepage`, `bugs`, `keywords`, and `author`, so the npm page links back to the site and the issues instead of rendering blank.

### Fixed

- The tarball shipped `labs/TASKS.md` - this repo's session log - and shipped no `CHANGELOG.md`. `labs/` is not a published surface at all now: it is a working notebook, and a notebook that ships becomes a promise. `npm pack` is eleven files: the CLI, the spec, the readme, the notes, and the two examples.
- The README's relative links (`./SPEC.md`, `./examples/demo/`) resolved on GitHub and 404'd on the npm page. They are absolute now.
- The landing moved to its own host. `site.config.js` carried `https://backstruct.pages.dev` as `url`, so the baked canonical, the sitemap, `robots.txt`, the Open Graph URLs, and the docs footer's Terms/Privacy/Web links all named the Pages subdomain. They name `https://backstruct.creadev.org` now.

## [0.2.0] - 2026-12-20

### Added

- `check --evidence <dir>` writes the audit bundle: the registry, the fixture receipts, the run report, a `manifest.json` with a sha256 per file, and a `SHA256SUMS` file that `sha256sum -c` reads.
- `retire --approver <who>` records who signed a retirement, and refuses when the approver is also the owner (SPEC 1 section 7.5).
- The findings are sorted by place, so two runs over the same tree print the same bytes.
- `backstruct --help` prints the verbs and flags without reading anything, and now names all of them.
- `page` and `retire` answer `--json` like the other verbs, so the whole contract holds.
- Docs: the registry, gates, evidence, and adoption pages; the landing, the shared why/what/how pages, and the legal pages now describe backstruct rather than the shell it was stamped from.
- A real registry entry: `cli-page-rename`, with a proof in `tests/docs.test.cjs`.

### Changed

- `retire` exits 1, not 2, when the tree refuses it: a proof that still runs, an approver who is also the owner, an entry with no `replace`. Exit 2 is now only for a wrong call - no `--version`, an id the registry does not have.
- `docs/shell-cli.md` is now `docs/cli.md`. The old `/shell-cli/` permalink redirects to the new page, so inbound links keep working.
- `npm run build` prerenders the landing (`web/`), which is what the deploy lane expects; `npm run page` regenerates `back/index.md` and `docs/back.md`.
- The annotation scan ignores markdown fences and inline code spans, so a page that teaches the annotation form does not have to declare its examples.

### Fixed

- `back-code` tells the two annotation forms apart: a live `BACKSTRUCT:` on a retired id fails, a `BACKSTRUCT-TOMBSTONE:` on a live id fails, and a tombstone annotation no longer satisfies an entry's `code` claim. Before this, a shim could keep answering after the registry said its entry had died.
- The release gate passes again: the changelog carries a dated version heading and the announcement post exists.
- The landing's code samples pointed at `bin/coreforge.mjs`; they now describe a project's own `src/args.mjs`.
- The footer's maker link pointed at the GitHub profile while the label said `backstruct`; both now point at the repository.
- The content security policy allows only same-origin script, style, font, image, and connect sources, which is what the privacy page claims.
- `check --evidence` prints the `cd <dir>` that makes its own `sha256sum -c` instruction true.
- `page` writes a `/back` page that renders: an empty table now carries a placeholder row kramdown parses (a row of hyphens is prose to it), and the docs copy keeps its heading instead of starting mid-sentence.
- Every docs page opens with one `h1`; the five pages that began with prose now begin with their title.
- The landing's shared-content renderer draws tables (`web/src/components/markdown.js`), so the field and gate lists on `/what` are tables on both halves instead of a line of pipes on the landing.
- `docs/cli.md` documented the verbs but six of the flags `--help` prints - `--registry`, `--dir`, `--changelog`, `--pkg`, `--discussions`, `--today` - appeared nowhere on the page. It has a flags table now, one row per switch, with the verb that reads it and its default.
- The docs URL was a dead link: `site.config.js` declared `https://docs.backstruct.pages.dev`, which answers 404 for every path, while the lane publishes this repo's docs to the family's Pages site at `https://docs.creadev.org/backstruct/`. `docs.host`, `docs.baseurl`, and `docs.url` now name that host and path, `npm run sync` writes the baseurl into `docs/_config.yml`, and every internal docs link carries it - the built docs and the landing's docs links were both 404ing before this.
- CI: the battery ran poststruct twice. The explicit step wrote a `poststruct.config.json` at the root to arm the prose pack, and the `SHIPPED` gate read that same file and armed the same pack again - which poststruct refuses as a name collision, so every push failed in CI while the gates passed locally. The gate owns that audit; the duplicate step is gone.
- The docs lane gets its paragraph rhythm back (`docs/assets/site.css`): the layout's reset zeroes every margin and nothing restored one, so two paragraphs read as a single block. Docs tables also fit a phone now - unbreakable code tokens wrap.
- The legal page titles follow the site's `Page - what it is` form instead of `Page | site`.

## [0.1.0] - 2026-12-19

- Initial site, stamped from the coreforge shell.
