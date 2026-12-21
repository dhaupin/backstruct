# backstruct

**The rewind schema.** One registry, one annotation form, seven gates, eight verbs - for everything a project carries for compatibility's sake: aliases, renames, moved config keys, shims, data migrations, retired surfaces and URLs, and the frozen artifacts that keep the old shapes runnable.

The point is not to keep legacy alive. It is to make legacy **findable, provable and finite**: every entry names its replacement (or records that there is none), a proof, and the date it dies. A passed date fails the build; moving that date later needs a recorded decision.

| | |
| --- | --- |
| **[SPEC.md](https://github.com/dhaupin/backstruct/blob/main/SPEC.md)** | SPEC 1, normative: the registry grammar, the seven kinds, the seven gates, the verb contract, the evidence model |
| **[labs/prd-backstruct.md](https://github.com/dhaupin/backstruct/blob/main/labs/prd-backstruct.md)** | the PRD: why it exists, argued with receipts (coreforge#298) |
| **[examples/coreforge.back.json](https://github.com/dhaupin/backstruct/blob/main/examples/coreforge.back.json)** | a real eight-entry registry, from coreforge's own legacy |
| **[examples/demo/](https://github.com/dhaupin/backstruct/blob/main/examples/demo/)** | the smallest tree that passes: one entry, the code that carries it, the proof that runs - and the retire loop that closes it |

```bash
npm i -g backstruct             # or: npm i -D backstruct, then npx backstruct
```

Node 20 or newer. No dependencies: the tool is one file, `bin/backstruct.mjs`. Until the first publish the package is not on the registry yet, so run it from a clone: `node bin/backstruct.mjs check`.

```bash
backstruct check                 # the seven gates: dates, code<->registry, proofs, targets, silent aliases, order, tombstones
backstruct plan                  # what is safe to retire now, and what blocks each item
backstruct trace <thing>         # who still touches this
backstruct fixtures              # materialize the old versions themselves and write run receipts
backstruct retire <id>           # remove the entry, refusing while a proof still exercises it
backstruct page                  # render the registry as the /back page a reader can check
backstruct drift --state <doc>   # refuse a state document that names no commit or has fallen behind
backstruct release               # refuse a version whose notes, package, and announcement disagree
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

Status: **implemented, v0.9.0.** `bin/backstruct.mjs` - one file, no dependencies - runs the seven gates, `plan`, `trace`, `fixtures`, `retire` (which writes a tombstone), `page` (which generates the human `/back` surface), `check --evidence` (which writes an offline-verifiable audit bundle), and the two receipt verbs, `drift` and `release` - five registry verbs and three surface verbs. The SPEC is the contract; the code is the proof that the contract is executable.

```bash
node bin/backstruct.mjs check --root /path/to/project --registry /path/to/back.json --version 1.9.0
node bin/backstruct.mjs plan  --root /path/to/project --registry /path/to/back.json --version 1.9.0
node bin/backstruct.mjs trace profile --root ...
node bin/backstruct.mjs retire profile-flag --version 2.0.0 --decision your-org/your-repo#412 --approver @reviewer
node bin/backstruct.mjs page  --root ...            # writes back/index.md; --md and --html add a surface
node bin/backstruct.mjs check --evidence evidence/  # registry + receipts + report + sha256 manifest
node bin/backstruct.mjs drift --root ... --state STATE.md --max-behind 25   # does the stone still describe this tree?
```

The docs live at https://docs.creadev.org/backstruct/, and this repo's own registry is the `/back` page there: no entries today, and one tombstone - a docs page rename that the shell took back, recorded with its decision and its version.
