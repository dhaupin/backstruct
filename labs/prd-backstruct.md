# PRD: backstruct - the rewind schema

Status: draft, written 2026-12-19 by an OpenHands agent on behalf of @dhaupin. Not built. Audience: whoever builds it, and whoever inherits the legacy it is supposed to retire.

## 1. The problem, stated with receipts

Every long-lived tool carries two bodies: the thing it is now, and the thing it used to be. The second one is invisible. It lives in a rename nobody recorded, an alias that resolves forever because removing it might break someone, a config key that is read but never written, a code path kept for a shape nobody can reproduce any more, and a "temporary" shim from three years ago that every new feature routes through.

The costs are not aesthetic. On 2026-12-19, auditing coreforge against its own published versions, we found that a tree stamped by 1.5-1.7 goes **red after a clean `coreforge update`** - three gates fail that passed before the update - while a tree stamped by 1.8+ upgrades clean (coreforge#298). Nothing in the repo said which shapes still had to work; the upgrade matrix that found it had to be built from scratch, by hand, from npm. That is the exact information backstruct exists to hold: *which pasts we support, until when, proven how, and what is safe to delete today.*

The same audit found the family's own rule in the wild: `renamedFrom` exists because "an alias that outlives its rename is a permanent second name for a pack that no longer has that name, and it rots both ends" (packstruct#150). The rule is right. What is missing is a place to keep the record, a way to prove the record still runs, and a gate that refuses to let it outlive its date.

## 2. What it is

**backstruct is a schema, a registry and a verb set for everything a project carries for compatibility's sake** - and the thing that makes that inventory finite instead of permanent.

One file per repo, `back.json`, in the packstruct SPEC-1 spirit: a manifest of typed entries, each with a reason, an owner, a replacement, a proof, and an end date. Plus three properties that make it different from a changelog or a `DEPRECATED.md`:

1. **Pulled from code.** The registry and the code must agree, in both directions: an entry whose code is gone is stale and fails; code that carries a `BACKSTRUCT:` annotation with no entry is undeclared and fails. The inventory cannot drift from reality because the gate reads both.
2. **Runnable.** Every entry names a `proof` - a fixture that still exercises the old path. Old versions materialize from the registry (`npm`/`pip`/`cargo`), old shapes are stamped from frozen templates, old configs are checked in. A legacy path that cannot be run cannot be trusted, and cannot be retired safely either.
3. **Finite.** Every entry has an `until` (semver or date). A passed `until` fails the gate. The default state of legacy is *dying*, not *maintained*, and the date is what makes that visible.

## 3. The shape

```jsonc
// back.json - the rewind schema. One file, one registry, no nesting of concerns.
{
  "spec": 1,
  "project": "coreforge",
  "entries": [
    {
      "id": "profile-flag",
      "kind": "surface",              // alias | rename | key | surface | shim | data | artifact
      "what": "--profile <name>",     // the thing that exists for compatibility
      "replace": "--preset <name>",   // what new work uses
      "since": "1.10.0",
      "until": "2.0.0",               // semver for libraries, ISO date for services
      "why": "the preset frame replaced the profile enum; the flag stays readable for one minor",
      "proof": "tests/presets.test.cjs#profile is a deprecated alias",
      "code": ["bin/coreforge.mjs:612", "lib/presets.mjs:88"],
      "owner": "@dhaupin"
    },
    {
      "id": "cli-page-move",
      "kind": "rename",
      "what": "docs/cli.md",
      "replace": "docs/shell-cli.md",
      "since": "1.8.0",
      "until": "1.12.0",
      "why": "the page grew past one verb table and was renamed",
      "proof": "labs/fixtures/trees/1.6.0#docs links passes",
      "code": ["lib/scaffold.mjs:MOVED_PAGES"],
      "owner": "@dhaupin"
    }
  ]
}
```

The seven kinds, and what each one is allowed to mean:

| kind | what it records | the exit |
| --- | --- | --- |
| `alias` | a name that still resolves to a new one | must die at `until`; the family rule says a *renamed* thing should FAIL naming the new one, not silently resolve |
| `rename` | a path/name that moved, with the old one still served | dies when no supported version's trees carry it |
| `key` | a config field that moved, changed shape, or stopped being written | dies when no proof reads it |
| `surface` | a CLI verb/flag/export that is superseded | dies at the next major |
| `shim` | code that exists only to translate old to new | dies with its proof |
| `data` | a schema version with a forward migration | dies when the oldest supported version is past it |
| `artifact` | a frozen fixture that keeps an old shape runnable (a stamped tree, a lockfile, a tarball) | dies with the migration it proves |

## 4. Verbs

```bash
backstruct check                 # the gate: entries <-> code, dates, dangling targets, proofs
backstruct plan                  # what is safe to retire NOW, and what blocks each item
backstruct trace <thing>         # who still touches this: proofs, code, fixtures, other entries
backstruct fixtures              # materialize the old shapes (npm versions, frozen trees) and run the proofs
backstruct retire <id>           # delete the entry + its shim, refusing while a proof still exercises it
```

`plan` is the one that earns the tool its keep: it answers "what can I delete this week" with a list, and "why can't I delete this" with the proof that still runs.

## 5. Gates (each names file:line, and fails at cause)

- **`back-dates`** - every entry has `until`; a passed `until` fails with the entry id and the date. Legacy without a death date is not legacy, it is the product.
- **`back-code`** - both directions: an entry whose `code` locations no longer exist is stale; a `BACKSTRUCT:` annotation in the tree with no entry is undeclared. (Same shape as coreforge's MANIFEST pins: the receipt and the tree cannot disagree.)
- **`back-proof`** - an entry with no runnable `proof` fails; a proof that has stopped exercising the old path fails. A shim with no proof is a rumour.
- **`back-target`** - an alias/rename/key whose `replace` no longer exists is dangling: it points at something that itself was retired, which is how a chain of aliases forms.
- **`back-silent-alias`** - the packstruct#150 rule as a gate: a *renamed* thing that resolves silently where the family convention is "the old name fails, naming the new one" fails. (Aliases for user-facing flags are allowed to resolve; renames of owned namespaces are not. The distinction is the point.)
- **`back-order`** - a removal that lands before its `until` fails; a version bump that deletes an entry without recording the migration fails.

## 6. What it is not

- **Not a changelog.** A changelog says what happened; backstruct says what still has to work, until when, and how you prove it.
- **Not a codemod tool.** It does not rewrite your tree. It tells you what is safe to rewrite, and refuses the rewrite while something still depends on the old shape.
- **Not a dependency graph.** It is about *your* carried compatibility, not your dependencies' versions.
- **Not "keep everything forever".** That is the failure mode it exists to end. The `until` is the product.
- **Not a monorepo.** One `back.json` per repo; the family's naming rule (packstruct#150) makes cross-repo collisions impossible without a central registry.

## 7. First cut: coreforge's inventory, today

The argument for the format is that coreforge already carries at least eight entries, and until now they lived only in prose:

| id | kind | what | until |
| --- | --- | --- | --- |
| `profile-flag` | surface | `--profile` reads as `--preset` | 2.0.0 |
| `ledger-rename` | rename | `packs/public/ledger` -> `coreforge-ledger`, `renamedFrom` records it | already failing-by-name (the rule, done right) |
| `cli-page-move` | rename | `docs/cli.md` -> `docs/shell-cli.md`, inbound links broken in site-owned pages (coreforge#298 leg 1) | next minor |
| `lane-default` | key | a stamp wrote `publish.yml` unconditionally; `release.publishers` is the truth now (coreforge#299) | 1.12.0 |
| `routes-derive` | key | the config re-render derives `routes` from nav, inventing paths old trees never had (coreforge#298 leg 2) | the migration that stops re-deriving |
| `tree-1.5-1.7` | data | trees stamped 1.5-1.7 must upgrade clean: three gates today say they do not | the leg 1+2 fix |
| `content-alias` | alias | a preset named `content` is data, not a type | 2.0.0 |
| `matrix-fixtures` | artifact | the upgrade matrix (1.4-1.9 trees) is the proof set, built by hand tonight | permanent, that is the point |

`backstruct fixtures` on coreforge would materialize exactly what `labs/TASKS.md` describes doing by hand: `npm i -g --prefix ... coreforge@<version>`, `create` into an empty dir, upgrade with the tarball, run the battery, diff the result. That is a runnable proof of a compatibility claim, which is the whole idea.

## 8. Phases

1. **Spec + gate.** `back.json` grammar (SPEC 1, like packstruct), the six gates as a single `backstruct check`, and the annotation form per language (`// BACKSTRUCT: <id>` / `# BACKSTRUCT: <id>`).
2. **coreforge adopts.** The eight entries above, with the matrix trees as `artifact` proofs. This is the forcing function: the first `check` will fail on something real.
3. **`plan` + `trace`.** The verbs that make retirement a decision instead of a wish.
4. **`fixtures`.** Materialize old versions, run proofs, report drift.
5. **Family adoption** - whichever sibling carries the most aliases (mycelium's pack aliases are the obvious second user).

## 9. Open questions

- **Semver or date for `until`?** A library's compatibility is versioned; a service's is dated. Probably both fields, one required.
- **Who owns a proof when the code it proves is deleted?** The fixture outlives the shim on purpose; it must fail loudly when the old path stops working, not silently pass.
- **How does the scan work in a polyglot tree?** Annotations are per-language; the scan is a list of (glob, comment form) pairs, declared in `back.json` so it is inspectable.
- **Does an alias ever get to resolve?** The family rule says a renamed owned name fails and names the new one. A user-facing flag is a different animal - it should resolve, warn, and die on schedule. Two behaviours, two kinds (`alias` vs `rename`), and the gate keeps them apart.
- **What stops the registry becoming a graveyard?** Only `until` and the `plan` verb. If an entry's date keeps moving, that is a product decision, and it should be visible in the diff - an `until` bump is the honest signal that we chose to keep carrying something.

## 10. Why this is worth building

Because the alternative is what every long-lived project already does: carry the past silently, discover it in production, and keep an alias alive because nobody can prove it is dead. The receipt from tonight is that a 1,510-downloads-a-week upgrade path was broken and no file in the repo said so. A registry that says *what we still support, until when, proven how* would have made that a one-line lookup.
