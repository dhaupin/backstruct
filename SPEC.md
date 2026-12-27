# backstruct SPEC 1

Status: draft for ratification, 2026-12-19. **Normative.** Where [the PRD](https://github.com/dhaupin/backstruct/blob/main/labs/prd-backstruct.md) argues, this decides. Owned by @dhaupin; written by an OpenHands agent on their behalf.

## 0. Scope, and the non-goals that keep it lean

In scope, and nothing else: **one registry file**, **one annotation form**, **seven registry gates**, **nine verbs** (five registry, three surface, one audit), **one report format**, **one append-only history**.

Explicitly out of scope, so the spec cannot grow a body: a plugin system, a daemon, a database, a UI, network calls at check time, codemods that rewrite your tree, version resolution, dependency graphs, per-language SDKs (the annotation is a *comment*; the scanner is a glob list). If a proposal needs any of those, it is a different tool.

## 1. Terms

| term | meaning |
| --- | --- |
| **entry** | one record of carried compatibility: something that exists for the past's sake |
| **kind** | the entry's type; seven, closed set (section 3) |
| **registry** | the repo's `back.json`; the only file the tool reads for state |
| **annotation** | `BACKSTRUCT: <id>` in a comment in the tree; the code-side half of the registry |
| **proof** | a runnable check that still exercises the old shape (a test, a fixture, a stamped tree) |
| **run receipt** | the record a `fixtures` run leaves: what ran, against what, what happened |
| **decision** | the durable record of a choice to keep carrying something past its date (an issue, an ADR, a PR) |
| **retirement** | the removal of an entry, recorded in history with its evidence |

## 2. The registry file

`back.json`, repo root, **valid JSON** (no comments; the PRD's `jsonc` sample is illustrative).

```jsonc
{
  "spec": 1,
  "project": "coreforge",
  "untilScheme": "semver",        // "semver" | "date" - one per project, never mixed
  "scan": [                        // how annotations are found; inspectable, no magic
    { "glob": "bin/**/*.mjs", "comment": "//" },
    { "glob": "lib/**/*.mjs", "comment": "//" },
    { "glob": "scripts/**/*.py", "comment": "#" }
  ],
  "entries": [ /* section 3 */ ],
  "tombstones": [ /* section 7.8 - append-only, written by retire, never hand-edited */ ]
}
```

**Scan rules.** Each rule is `{ glob, comment }` and both are required. The glob grammar is `*` within a segment and `**` as a segment of its own; any other character (`?`, `[]`, `{}`, `!`) or a `**` inside a segment is refused rather than taken literally, because a rule that matches nothing is indistinguishable from a clean tree. `comment` is the marker a claim must follow on its line: the scan reads a line, not a parse tree, so the marker is what separates an annotation from a name that happens to appear in the text.

**Entry fields.** `id` MUST match `^[a-z][a-z0-9-]{2,40}$` and be unique. `kind` MUST be one of the seven. `what` and `replace` are the before/after pair (`replace: null` means "nothing replaces it; it just goes", which a live entry may say - but a tombstone must name a replacement, because its job is to answer what a reader should use instead, so `retire` asks for one before it writes the record). `since` and `until` use the project's `untilScheme`. `why` is one sentence a newcomer can act on, and it is required: a record with no reason is a rule nobody can evaluate. `proof` names a runnable check - a path inside the tree, never a URL. `code` lists the locations that carry the annotation (or the shim's files); a `path:line` entry is checked at that line, and a directory entry owns everything under it. Both are paths inside the tree: one that leaves it is not evidence the tree carries, and the loader refuses it. `owner` is required. `approver` and `decision` are required for retirement evidence (section 7), optional while the entry is live.

`until` MUST be present. **An entry without a death date is not legacy, it is the product** - the gate refuses it.

`since`, `until`, `deprecatedIn`, a `data` migration's `from`/`to`, and a tombstone's `died` are all versions in the project's scheme, and the gates read them: a value the scheme cannot parse is a `back-dates` (or `back-tombstone`) finding, not a date that compares as "long ago". The order is checked too - `since` before `until`, `deprecatedIn` no later than `until` - because an entry that dies in the version it was born is not a deprecation. Under `date`, a date has to be on the calendar: `2026-02-30` is not a deadline.

**The loader enforces this section** (exit 2, naming the record) before any gate runs: `spec` is `1`, `project` names something on one line (a control character is refused, because the generated page renders the name into frontmatter), a key that appears twice in one object is refused rather than resolved (JSON keeps the last one, so the file a reviewer approved would not be the registry that runs), `entries` and `tombstones` are arrays (an omitted list reads as an empty one), `scan` is an array, every `scan` rule has a `glob`, `untilScheme` is present and is `semver` or `date` - the loader does not guess a scheme, because the two parse the same string differently, an `id` matches the pattern above and is unique within its list, `kind` is one of the seven, an entry names its `what`, its `owner`, and its `why`, an entry's `fixtures` - when present - is an array of `{ registry, spec }` (on the entry, not on the document: a registry-level `fixtures` is a key this section does not name), and a `spec` is a package (`name`, `name@version`, `@scope/name@version`, `name==1.0`) or a `./`-relative artifact the tree carries - a URL or a path outside it is refused, because `npm pack` and `pip download` both accept one, a `proof` or a `code` path that resolves outside the tree is refused, and a field this section does not name is refused with the field it probably meant - a misspelled `fixtures` is a claim that vanishes while the entry still looks checked, and a field that belongs to the other record is named as such.

**The glob grammar is two characters.** A rule reads `*` within a segment and `**` as a segment of its own; nothing else. `?`, `[a-z]`, `{a,b}`, `!` and `..` are refused rather than read as literals, because a rule that matches nothing looks exactly like a rule that matches something and finds no annotations - the tool would be blind and report a clean tree. A glob is a path inside the tree: no leading `/`, no empty segment (a trailing or doubled slash is one, and is refused). A `**` segment matches any number of directories, and at the end of a rule it matches the file too: `lib/**` reads every file under `lib`, so a rule written that way is not a rule that scans nothing. The gates report on the tree; a registry the loader cannot trust has no tree to report on. An id outside the pattern is refused rather than tolerated, because no annotation could ever match it - the entry would sit in the registry looking healthy and enforcing nothing.

## 3. Kinds (closed set, required fields each)

| kind | `what` | `replace` | extra requirement |
| --- | --- | --- | --- |
| `alias` | the old name | the new name | `resolves` boolean, always. **A renamed owned name MUST be `resolves: false`** (it fails and names the new one - packstruct#150); a user-facing flag MAY be `true`, and so may a value-shaped name (a preset, a config value) when the entry sets `userFacing: true` |
| `rename` | the old path | the new path | both are tree-relative paths; the old one MUST still be served (a stub, a redirect, a moved-link rewrite) |
| `key` | the old config path | the new config path or `null` | `migration` names the code that reads the old shape |
| `surface` | the verb / flag / export | its replacement or `null` | `deprecatedIn` names the version the warning started |
| `shim` | the translation it performs | `null` | `code` MUST list exactly the shim's files; `proof` MUST exercise both sides |
| `data` | the schema version | the migration id | `from`/`to` versions; the migration MUST be idempotent or refuse |
| `artifact` | the frozen artifact, named so a reader knows which one | `null` | `proof` MUST be the run that uses it; the fixture MUST be committed or reproducibly materialized |

## 4. Annotations

Form: `BACKSTRUCT: <id>` inside a comment, on one line, anywhere in a file matched by `scan`, after the comment marker its rule declares - the marker is the last thing on the line before the token (decoration a comment form puts between the two, such as the `*` of a `/**` block, is allowed), because a `//` elsewhere to its left is a URL in a string, not a comment. In a markdown file a fenced block and an inline code span are examples of the form, not claims in the tree - a page that teaches the annotation has to be able to show one - so a real claim on a page sits outside both. A line scanner cannot see where a block ends, so the only location an annotation satisfies is the line it sits on: `code` names the lines that carry an annotation, not the extent of the code it describes. A scan MUST NOT follow symlinks and MUST NOT enter `node_modules`, `.git` or `.backstruct` (a `glob` naming one of them MUST be refused: it can never match) (the tool's own cache, whose materialized fixtures are frozen copies of old code rather than claims in this tree); a `code` location that is a symlink MUST be reported as one rather than as a missing annotation.

Two-directional rule, both halves normative:

1. An annotation whose `id` has no entry **fails** (`back-code`, undeclared).
2. An entry whose `code` locations no longer exist, or no longer carry the annotation, **fails** (`back-code`, stale).

This is the property that makes the registry honest: it is not a list you maintain, it is a claim the code has to keep making.

## 5. Verbs (normative CLI contract)

| verb | does | writes |
| --- | --- | --- |
| `backstruct check` | runs the seven gates | nothing |
| `backstruct plan` | lists what is retirable now, and what blocks each item | nothing |
| `backstruct trace <thing>` | who still touches this: annotations, proofs, fixtures, code locations, other entries - and which of those matched | nothing |
| `backstruct fixtures` | materializes the old versions themselves and writes a receipt per artifact | run receipts |
| `backstruct retire <id>` | removes the entry, refusing while a proof still exercises it, and writes the tombstone that replaces it | history record + tombstone |
| `backstruct verify <bundle>` | re-judges an evidence bundle: its digests, its arithmetic, its subject, and a second run of `check` | nothing |

**Exit codes:** `0` clean, `1` findings (the run is a report, not a crash), `2` usage or environment (unreadable registry, missing tool). **`--json`** MUST be available on every verb, MUST print exactly one object carrying `ok`, and MUST be the same data the human output renders - no less; a refusal under `--json` is `{"ok":false,"error":{"message","code"}}` on stdout, with `code` equal to the exit code, and nothing on stderr. A flag takes its value as `--flag value` or `--flag=value`, the verb may appear anywhere among the flags, and **an unknown flag is usage (2), never ignored** - a typo that runs something else and passes is worse than a refusal. `--version` with no value prints the tool's own version and exits 0; with a value it is the version that removes an entry. An unexpected internal error is exit 2 with one sentence and no stack trace (`BACKSTRUCT_DEBUG=1` brings the stack). **Human output MUST name a place for every finding** - a gate that cannot point at a place is a rumour. A tree finding names `file:line`; a registry finding names the entry id (`back.json:profile-flag`), because a JSON line number moves whenever an entry above it changes and the id does not.

**Determinism:** identical inputs produce byte-identical output. Findings are sorted by place, then by gate. No wall clock in generated surfaces; the only timestamps are in run receipts, which exist to record a moment.

`retire` does not edit the tree. It removes the entry and writes the tombstone; replacing the shim with a stub, or deleting it, is the caller's edit - and the tree cannot quietly keep the shim, because a live `BACKSTRUCT:` annotation on a retired id is a `back-code` finding.

Four more verbs are additive to this contract and change none of it: `page` renders the registry as a human page, `drift` compares a state document with the tree it describes, `release` checks a version against its notes and announcement, and `verify` re-judges an evidence bundle in a fresh process - the one answer that hashes cannot give (section 7.6).

## 6. Gates (seven, exact semantics)

The seven here are the registry gates `check` runs. The seventeen the receipt verbs carry - ten `bundle-*` in `verify` (section 7.6), four `release-*` behind `release`, three `drift-*` behind `drift` - are specified with those verbs, so a gate always has a page and a contract.

| gate | fails when | message shape |
| --- | --- | --- |
| `back-dates` | `since` or `until` missing or unparseable in the project's scheme; `since` not before `until`; a kind's own date field missing or unparseable (`deprecatedIn`, `from`/`to`); `until` in the past with no `decision` | `back.json:profile-flag: until 2.0.0 passed (at 2.1.0) with no decision` |
| `back-code` | stale entry, undeclared annotation, a scanned file that cannot be read, or a `shim` with no `code` | `lib/x.mjs:88: BACKSTRUCT: foo has no entry` |
| `back-proof` | no proof, a proof that no longer exercises the old shape, a `key` move with no `migration`, or a declared fixture with no receipt (or a receipt that no longer matches the artifact) | `back.json:ledger-rename: proof tests/ledger.test.cjs not found` |
| `back-target` | `replace` points at something that itself was retired (a chain), a `rename` names no `replace`, or a `rename`'s `what`/`replace` is not a tree-relative path (a URL, an absolute path, a `..`) | `back.json:cli-page-move: replace "docs/cli.md" is itself retired` |
| `back-silent-alias` | a `rename` or an owned `alias` that resolves silently, or an `alias` that declares no `resolves` | `back.json:content-alias: alias of an owned name must not resolve` |
| `back-order` | a tombstone that died before its `until` with no `decision` | `back.json:profile-flag (tombstone): retired at 1.9.0 before its until 2.0.0, with no decision` |
| `back-tombstone` | a retired entry with no tombstone; a tombstone with no `what`, no readable `died`, no `replace`, or older than its entry | `back.json:profile-flag (tombstone): no died version` |

## 7. Evidence and traceability (the ISO / enterprise half)

An auditor does not ask "is this deprecated". They ask **who decided, when, on what evidence, and can you prove the record was not edited afterwards.** backstruct answers all four from files in the repo.

1. **Every entry is a record.** `id`, `what` → `replace`, `since`, `until`, `why`, `owner`, `proof`, `code`. No entry exists without an owner and a reason.
2. **Run receipts.** `fixtures` materializes each declared old version with `npm pack` or `pip download` and writes a receipt entry per fixture - keyed `<id>:<registry>:<spec>`, naming the artifact beside the receipt, its sha256, and the date it was resolved. The tool does not execute the proof: it proves the artifact is the one the proof runs against, and `check` recomputes the digest so an artifact that changed under its receipt is a finding. Receipts are what turn "the old version still works" from an assertion into a claim tied to bytes.
3. **Append-only history.** `retire` appends a record: the entry as it stood, the proof it named, the `approver`, the version the thing left in. History is never rewritten, only appended - so the diff of a retirement is auditable and the registry stays small.
4. **Change control on the date.** Moving an `until` **later** requires a `decision` (issue/ADR/PR link) in the same commit. The gate refuses a passed `until` with no decision; a bump made before the date passes is visible in the diff of `back.json` and carries its decision in that commit. This is the anti-graveyard rule: carrying something longer is allowed, but it must be a decision somebody signed, not a drift nobody noticed.
5. **Separation of duties.** When `approver` is set, `retire` MUST refuse if the approver and the owner are the same person, compared as handles: case and a leading `@` do not make a second person, so `@Dhaupin`, `@dhaupin` and `dhaupin` are one identity. Off by default (a solo repo is lean); on for a team, which is where an auditor looks.
6. **Evidence bundle.** `check --evidence <dir>` writes the bundle an audit wants: `back.json`, the receipts, the run's `report.json`, and a `manifest.json` of sha256 digests over all of them, plus the same digests in a `SHA256SUMS` file that `sha256sum -c` reads. Tampering shows up as a digest mismatch without any server, account or SaaS.

   A digest proves the files are the ones `manifest.json` names. It does not prove the report is what this tool says about the tree: delete a finding from `report.json`, set `ok` to `true`, recompute the digests, and `sha256sum -c` passes clean. `backstruct verify <bundle>` is the second judge. `bundle-manifest`, `bundle-sums`, `bundle-digest` and `bundle-json` check the bundle's shape and arithmetic; `bundle-missing` and `bundle-stray` its file set; `bundle-report` and `bundle-agree` that the report is internally consistent and agrees with what the manifest names; `bundle-drift` that the bundle's subject (the registry, the receipts, and the version the report records with `versionFrom`) is still the tree's; and `bundle-rerun` that a fresh run of `check`, dated to the bundle's own day, finds exactly what the bundle reports. It reports **reproduced**, never *authentic* - there is no signature and no trust anchor in the loop - and it refuses a bundle whose subject has moved, because a true statement about last week's tree is not evidence about this one.
7. **Traceability of a version.** A release's CHANGELOG entry MUST name the entries it retires (`retires: profile-flag`), so "which version removed X, on whose decision" is a grep, not an archaeology dig. This one is a review convention: the `release` verb checks the version, the dated heading, and the announcement, not the registry.

### 7.8 Tombstones - the record where the thing used to be

Deleting a legacy thing leaves a hole, and a hole is where the next person wastes a day: they search for the old name, find nothing, and assume it never existed - or worse, that it still works. A **tombstone** is the record left at the site of the removal, so the old name still resolves *to an explanation* instead of to silence.

Three forms, all required where they apply:

1. **Registry tombstone** (always). `retire` appends to `tombstones`:

```jsonc
{
  "id": "profile-flag",          // the id the entry had
  "kind": "surface",
  "what": "--profile <name>",
  "replace": "--preset <name>",
  "since": "1.0.0",              // the dates the entry claimed when it died,
  "until": "2.0.0",              // kept so back-order can judge `died`
  "died": "2.0.0",               // the version that removed it, never a range
  "decision": "your-org/your-repo#412",
  "retiredBy": "@dhaupin",
  "proof": "runs/receipts/2026-12-19T22-10-profile-flag.json",
  "why": "one minor of warning was enough; no tree in the matrix used it"
}
```

2. **Code tombstone** (where the code was). A one-line comment at the removal site, or at the top of the file that replaced it: `BACKSTRUCT-TOMBSTONE: profile-flag -> --preset, died 2.0.0`. It is a comment, not a shim: it costs nothing at runtime and it is what a `grep profile` finds.

3. **Surface tombstone** (where a URL or a name was). A `rename` or an `alias` whose old name is still served is already a tombstone with a redirect. When the old name is no longer served, the docs page it pointed at keeps a stub: the old permalink, one sentence, and a link to the replacement. A 404 is a tombstone with the inscription sanded off.

Rules: a tombstone is **append-only** (a tombstone is never edited, only superseded by a later one), it MUST name the `died` version and the `replace`, and `trace <old name>` MUST find it - the whole point is that the old name still answers "what happened to me". A tombstone is not an entry: `plan` never lists it, and its `since`/`until` are the dates the entry claimed at the moment it died - kept so `back-order` can judge whether `died` came early, and read in the project's scheme like every other date, not a deadline, because the thing is already gone.

The two comment forms are not interchangeable, and `back-code` enforces the difference: a live `BACKSTRUCT:` annotation on a retired id fails (a shim that outlives its entry is the permanent second name this spec exists to prevent), and a `BACKSTRUCT-TOMBSTONE:` annotation on a live id fails as well.

The gate is `back-tombstone`: a retired entry with no tombstone fails, and so does a tombstone that cannot say when it died or what replaced it.

None of this needs a database. It is files, digests, and a gate - which is why it can live in the repo next to the code it describes.

## 8. Conformance

A conforming implementation MUST pass the conformance fixtures in `tests/` (added with the first implementation): one registry per gate that must fail, one that must pass, one `retire` that must refuse, one `plan` that must list a blocker, and one `--json` shape check; and one bundle whose report was edited with its digests recomputed - which `sha256sum -c` passes and `verify` must refuse. **No partial credit**: `check`, `plan`, `trace`, `fixtures`, and `retire` all conform, or the implementation is not SPEC 1.

## 9. Versioning

SPEC 1 freezes at ratification. Additive optional fields are 1.x; any change to a required field, a kind, a gate's semantics or an exit code is 2.0. The spec's own version lives in `back.json`'s `spec` field, so a tree declares which spec it speaks.
