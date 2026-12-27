# backstruct

**[Website](https://backstruct.creadev.org)** · **[Docs](https://docs.creadev.org/backstruct/)** · **[npm](https://www.npmjs.com/package/backstruct)** · **[GitHub](https://github.com/dhaupin/backstruct)** · part of **[creadev.org](https://creadev.org)**

**The rewind schema.** One registry, one annotation form, seven gates, nine verbs - for everything a project carries for compatibility's sake: aliases, renames, moved config keys, shims, data migrations, retired surfaces and URLs, and the frozen artifacts that keep the old shapes runnable.

The point is not to keep legacy alive. It is to make legacy **findable, provable and finite**: every entry names its replacement (or records that there is none), a proof, and the date it dies. A passed date fails the build; moving that date later needs a recorded decision.

A record is a JSON object with a date, a replacement, a proof, and an owner:

```json
{
  "id": "quiet-flag",
  "kind": "surface",
  "what": "--quiet",
  "replace": "--silent",
  "since": "1.0.0",
  "until": "2.0.0",
  "deprecatedIn": "1.4.0",
  "why": "one spelling for one idea",
  "proof": "proofs/quiet-flag.mjs",
  "code": ["bin/acme.mjs:88"],
  "owner": "@you"
}
```

The code carries one line where the claim lives - `// BACKSTRUCT: quiet-flag` - and the gate refuses either half without the other: an entry with no annotation, or an annotation with no entry. When the flag dies, `retire` moves the record to a tombstone naming the version it died in and the decision that killed it, so the next person finds an answer instead of a 404.

| | |
| --- | --- |
| **[SPEC.md](https://github.com/dhaupin/backstruct/blob/main/SPEC.md)** | SPEC 1, normative: the registry grammar, the seven kinds, the seven gates, the verb contract, the evidence model |
| **[labs/prd-backstruct.md](https://github.com/dhaupin/backstruct/blob/main/labs/prd-backstruct.md)** | the PRD: why it exists, argued with receipts (coreforge#298) |
| **[examples/coreforge.back.json](https://github.com/dhaupin/backstruct/blob/main/examples/coreforge.back.json)** | a real eight-entry registry, from coreforge's own legacy |
| **[examples/demo/](https://github.com/dhaupin/backstruct/blob/main/examples/demo/)** | the smallest tree that passes: one entry, the code that carries it, the proof that runs - and the retire loop that closes it |

```bash
npm i -g backstruct             # or: npm i -D backstruct, then npx backstruct
```

Node 20 or newer. No dependencies: the tool is one file, `bin/backstruct.mjs`. `backstruct` is on npm, and a clone runs the same verb without the install: `node bin/backstruct.mjs check`.

```bash
backstruct check                 # the seven gates: dates, code<->registry, proofs, targets, silent aliases, order, tombstones
backstruct plan                  # what is safe to retire now, and what blocks each item
backstruct trace <thing>         # who still touches this
backstruct fixtures              # materialize the old versions themselves and write run receipts
backstruct retire <id>           # remove the entry, refusing while a proof still exercises it
backstruct page                  # render the registry as the /back page a reader can check
backstruct drift --state <doc>   # refuse a state document that names no commit or has fallen behind
backstruct release               # refuse a version whose notes, package, and announcement disagree
backstruct verify <bundle>       # re-judge an evidence bundle: digests, the report's arithmetic, a second run
```

`backstruct --help` (or `-h`) lists the flags; with no verb it runs `check`.

Try it without a project of your own - the demo tree is one entry, the code that carries it, and the proof that runs:

```bash
git clone https://github.com/dhaupin/backstruct && cd backstruct
npx . check --root examples/demo     # or: node bin/backstruct.mjs check --root examples/demo
```

Two properties make it more than a `DEPRECATED.md`: the registry is **pulled from code in both directions** (a stale entry and an undeclared `BACKSTRUCT:` annotation both fail), and every entry carries something you can run - a proof the gate requires and, when the entry declares one, a fixture that materializes the old version itself from npm or PyPI with a digest to match.

Retirement leaves a **tombstone** at the site of the removal - a registry record, a one-line comment where the code was, and a stub at the old URL - so an old name still resolves to an explanation instead of to silence (SPEC 1 section 7.8).

Traceability is files, not a service: entries are records, `fixtures` writes run receipts, `retire` appends to an append-only history, `check --evidence <dir>` writes an audit bundle with sha256 digests, and a release that retires something names it in the changelog. That is the ISO/enterprise half, and it needs no database - see SPEC 1 section 7.

Status: **implemented, v1.1.0.** `check` runs seven of the tool's twenty-four gates; `verify` carries ten, `release` four, and `drift` three. `bin/backstruct.mjs` - one file, no dependencies - runs the seven gates, `plan`, `trace`, `fixtures`, `retire` (which writes a tombstone), `page` (which generates the human `/back` surface), `check --evidence` (which writes an offline-verifiable audit bundle), the two receipt verbs `drift` and `release`, and `verify` (which re-judges a bundle offline) - five registry verbs, three surface verbs, and one that audits the record. The SPEC is the contract; the code is the proof that the contract is executable. The repo also ships a [tresridge](https://github.com/dhaupin/tresridge) pack, `packs/public/backstruct-relations`, which lints the cross-record law `check` does not run (one proof standing for two claims, a decision closing two tombstones); it is a CI lane and a devDependency, not part of the published tool, which still installs with nothing.

```bash
node bin/backstruct.mjs check --root /path/to/project --registry /path/to/back.json --version 1.9.0
node bin/backstruct.mjs plan  --root /path/to/project --registry /path/to/back.json --version 1.9.0
node bin/backstruct.mjs trace profile --root ...
node bin/backstruct.mjs retire profile-flag --version 2.0.0 --decision your-org/your-repo#412 --approver @reviewer
node bin/backstruct.mjs page  --root ...            # writes back/index.md; --md and --html add a surface
node bin/backstruct.mjs check --evidence evidence/  # registry + receipts + report + sha256 manifest
node bin/backstruct.mjs drift --root ... --state STATE.md --max-behind 25   # does the stone still describe this tree?
```

The docs live at https://docs.creadev.org/backstruct/. If you read one page, read [the life of an entry](https://docs.creadev.org/backstruct/start/): one flag from carried to tombstoned, with the output of every command, including the refusal that catches a deadline that passed with no decision. This repo's own registry is the `/back` page there: no entries today, and one tombstone - a docs page rename that the shell took back, recorded with its decision and its version.
