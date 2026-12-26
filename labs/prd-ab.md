# PRD: A/B in backstruct - two arms, one record

Status: draft, written 2026-12-20 by an OpenHands agent on behalf of @dhaupin. **Backlog - not built.** Audience: whoever builds it, and whoever runs the first experiment it holds.

## 0. The short answer

**Does backstruct support A/B today?** No - but it is one array and one annotation away, because an A/B test is the registry's own models with the polarity switched.

backstruct's entry shape is *a thing that exists for a reason other than being the product, with a replacement, an owner, a proof and a death date, and the code has to keep saying so.* An experiment is the same record seen from the other end: **two surfaces alive at once, one destine to die, the survivor chosen by evidence instead of by a rename.** The fields that make a deprecation honest - `code`, `proof`, `owner`, `why`, `until`, `decision` - are exactly the fields an experiment needs. What is missing is the pairing (nothing says these two live surfaces are one experiment), the switch (the one place the split is read), the allocation, and the winner.

**Could it?** Yes, and this document is the shape. It is deliberately small: one optional top-level array, one annotation form, five gates in the existing `back-` namespace, no new verb, and no change to any field a `spec: 1` tree already carries.

## 1. Why this belongs in this tool, with receipts

Three properties of backstruct make it the right home rather than a new tool:

1. **The registry is a claim the code must keep making.** An entry's `code` locations have to carry `BACKSTRUCT: <id>`, in both directions: a stale entry fails, an undeclared annotation fails (SPEC 1 section 4). An experiment's switch is the same kind of claim - *this line is where the split is decided* - and the same machinery can enforce it, if it is statement the scan can read.
2. **Two things that read as one are the defect family this tool keeps finding.** Round 65 (2026-12-20) fixed three surfaces that judged a spelling instead of a file, including `--root a --root b` judging the second tree in silence at exit 0. The tresridge audit found the same defect in its own parser the same week. An experiment is that shape at the level of product behaviour: two arms, one switch, and nothing in the tree that says which one a given request got.
3. **A gate must judge, or say it cannot.** The `back-proof` gate judges that the proof exists, is a file, is not the registry itself, and - when the entry declares `fixtures` - that the receipt matches the artifact's digest. It does **not** judge that the proof's assertions exercise the old shape, because a line scanner cannot. Every experiment gate in this PRD inherits that limit and states it (section 8), rather than pretending the gate is stronger than it is.

Also worth stating up front, because it shapes the schema: **the loader is key-strict.** Probe, 2026-12-20, on a valid tree with one entry:

```
$ jq '.experiments=[{"id":"unknown-key-probe"}]' back.json > t && mv t back.json
$ backstruct check
backstruct: back.json: unknown field "experiments" - the fields are the ones in SPEC 1 section 2 and https://docs.creadev.org/backstruct/registry/
$ echo $?
2
```

So a typo'd experiment block cannot sit in a registry looking checked. Adding this feature is therefore a deliberate, versioned surface change, not a key that quietly starts being read (section 10).

## 2. What an A/B experiment is, in backstruct's terms

- **Experiment** - a named pair of live arms, a hypothesis, one switch, an allocation, and a death date. Recorded once, in `back.json`.
- **Arm** - one of the two live surfaces. An arm *is a backstruct entry* (`kind: surface`, `key`, `shim`, `data` or `artifact`), with everything that already implies: `what`/`replace`, `since`/`until`, `owner`, `why`, `proof`, `code` and its annotation.
- **Switch** - the single `path:line` where the split is read. It carries `BACKSTRUCT-EXPERIMENT: <id>`, and the scan enforces both directions.
- **Split** - how the two arms are handed out. `proportional` is a bucketed share and carries an `allocation`; `switched` is a whole-population knob flipped deliberately, and carries none. A game's `SYN_SKIN_MERGE=1/0` is the second kind; a 25/75 rollout is the first. Both are experiments in this registry's sense because both have a hypothesis, a metric, a deadline and a winner - the record is about *ending* the thing, not about flipping it, which is what keeps this tool from becoming a feature-flag service.
- **Allocation** - for a proportional split, the share of traffic each arm receives, as two numbers in `(0,1)` summing to `1`.
- **Winner** - the arm that survives, recorded with the `decision` that ended the experiment. The loser is retired through the existing `retire` path, which writes its tombstone.

The model assumes that the two arms are *both live code in this tree*. A remote variant, a vendor's SDK, a feature flag served from a SaaS - none of them are arms; they are the consumer's business, not the tree's record. That is the same boundary the tool already draws around `proof` (a path inside the tree, never a URL).

## 3. What exists today, and the four gaps

| what an A/B needs | today | gap |
| --- | --- | --- |
| two live variants, each with code, proof, owner, dates | yes - two `surface` entries | none |
| one of them scheduled to die | yes - `until` per entry | none |
| the pair recorded as one experiment | no | **pairing** - nothing says the two entries belong together, so `plan` offers to retire either one while the other lives, and the two `until` dates drift apart one release at a time |
| each arm exercised by its own evidence | partly - each entry needs a `proof` | **distinctness** - nothing refuses the *same* proof path for both arms, which is one evidence standing in for two |
| the surviving arm recorded with a decision | partly - `decision` and `approver` exist for retirement | **winner** - there is no field that names which arm won, and nothing cross-checks it against the loser's removal |
| the split's single read point, pulled from code | no | **switch** - no annotation form, no gate |
| the split's proportions recorded | no | **allocation** - unrecorded, so two runs cannot be compared and an "experiment" at 100/0 passes as one |
| the loser's removal enforced | yes - `retire` + the rule that a live annotation on a retired id fails (`back-code`) | none |

Everything in the "none" column of the last row is already built, which is the argument for this PRD: four gaps, each small, over machinery that exists.

## 4. The shape

`back.json`, `spec: 1`, one new optional array. Illustrative JSONC; the real file is strict JSON.

```jsonc
{
  "spec": 1,
  "project": "coreforge",
  "untilScheme": "semver",
  "scan": [ { "glob": "lib/**/*.mjs", "comment": "//" } ],
  "entries": [
    { "id": "profile-flag", "kind": "surface", "what": "--profile <name>",
      "replace": "--preset <name>", "since": "1.6.0", "until": "2.0.0",
      "deprecatedIn": "1.6.0", "owner": "@dhaupin",
      "why": "the preset frame replaced the profile enum; the flag stays readable for one minor",
      "proof": "tests/presets.test.cjs#profile is a deprecated alias",
      "code": ["bin/coreforge.mjs:612"] },

    { "id": "preset-flag", "kind": "surface", "what": "--preset <name>",
      "replace": null, "since": "1.6.0", "until": "2.0.0",
      "deprecatedIn": "2.0.0", "owner": "@dhaupin",
      "why": "the arm the experiment is testing; it is the product if it wins",
      "proof": "tests/presets.test.cjs#preset selects the frame",
      "code": ["bin/coreforge.mjs:640"] }
  ],
  "experiments": [
    {
      "id": "preset-frame",                        // ^[a-z][a-z0-9-]{2,40}$, unique across entries and experiments
      "hypothesis": "one frame name with a preset value is easier to teach than an enum",
      "owner": "@dhaupin",
      "until": "2.0.0",                            // the moment both arms stop being allowed to live
      "arms": ["profile-flag", "preset-flag"],     // exactly two, each naming an entry in this registry
      "allocation": { "profile-flag": 0.5, "preset-flag": 0.5 },
      "switch": "lib/flags.mjs:41",                // the one line that reads the split; carries the annotation
      "decision": null,                            // set with winner when the experiment ends
      "winner": null                               // "profile-flag" | "preset-flag" | null
    }
  ],
  "tombstones": []
}
```

Field rules, chosen to match how the rest of the registry behaves:

| field | required | rule |
| --- | --- | --- |
| `id` | yes | same pattern as an entry id, and unique **across entries and experiments** - `trace <id>` has to mean one thing |
| `hypothesis` | yes | one sentence a newcomer can falsify. A registry with a reason for every deprecation but none for its experiments would be the wrong kind of strict |
| `owner` | yes | same rule as an entry's, and `back-owner`'s check is reused |
| `until` | yes | in the project's `untilScheme`. Under `semver` it must equal both arms' `until`; under `date` it must be no later than either arm's (section 6) |
| `arms` | yes | exactly two ids; each names an entry in `entries`; neither may be retired; neither may appear in another experiment |
| `split` | yes | `proportional` or `switched`. A proportional experiment carries `allocation`; a switched one must not - an allocation on a knob is a contradiction the gate refuses rather than resolves |
| `allocation` | when `split: proportional` | an object keyed by exactly the two arm ids, each a number in `(0,1)`, summing to `1` |
| `switch` | yes | `path:line` inside the tree, the line the annotation sits on |
| `winner` | when ended | one of `arms`; `null` while the experiment runs |
| `decision` | when ended | required exactly when `winner` is set (the retirement-evidence rule, reused) |
| `metric` | no | the name of the measure the decision was made on. Prose, not a gate: the tool stores *that* a decision was made on something, not the data |

The winning arm's entry is the product after the experiment: it keeps its own entry only if it still has compatibility obligations. The losing arm's entry is retired with `backstruct retire`, which writes the tombstone and refuses while a proof still exercises it. Nothing about this flow is new except the pairing.

## 5. The annotation

```
// BACKSTRUCT-EXPERIMENT: preset-frame
const arm = bucket(userId) < 0.5 ? 'profile-flag' : 'preset-flag'
```

Form: `BACKSTRUCT-EXPERIMENT: <id>` inside a comment, on one line, matched by the same `scan` rules and the same marker rules as `BACKSTRUCT:` (the marker must appear before the token; a fenced block or inline code span in markdown is an example, not a claim). The scan already reads a line at a time; this is a second token form over the same walk, not a second walk.

Both directions, as with entries:

1. A switch annotation whose id has no experiment **fails** (`back-arm-switch`).
2. An experiment whose `switch` line carries no annotation, or whose id is annotated in more than one place, **fails** (`back-arm-switch`).

The second half is the interesting one: **two read points is two experiments.** A codebase that grows a second place where the split is read has stopped being able to answer "which arm did this request get", and that is the moment the record is worth more than the feature. The gate refuses the shape rather than counting it.

## 6. The gates

Five, in the existing namespace, added to the seven in SPEC 1 section 6. Names and messages in the same voice as the rest; each names a place.

| gate | fails when | message shape |
| --- | --- | --- |
| `back-arm-pair` | `arms` is not two ids; an arm names no entry; an arm's entry is retired; an arm appears in two experiments; an experiment id collides with an entry id | `back.json:preset-frame: arm "preset-flag" has no entry` |
| `back-arm-proof` | the two arms cite the same proof file (one evidence cannot stand for two); an arm's entry has no proof (already `back-proof`, so this is the cross-arm half only) | `back.json:preset-frame: both arms cite tests/presets.test.cjs - one proof cannot be evidence for two arms` |
| `back-arm-dates` | an arm's `until` differs from the experiment's under `semver`; under `date`, an arm's `until` is later than the experiment's; `winner` set with no `decision`, or `decision` with no `winner` | `back.json:preset-frame: arm "profile-flag" until 1.12.0, the experiment until 2.0.0 - the loser must die when the experiment does` |
| `back-arm-winner` | `winner` names neither arm; `winner` set while the losing arm's entry is still live at the project's current version; `until` in the past (or the version passed) with no `winner` and no `decision` | `back.json:preset-frame: until 2.0.0 passed with no winner - an experiment with no loser is two products` |
| `back-arm-allocation` | a `proportional` experiment with no `allocation`, or a `switched` one that carries one; keys that are not exactly the arms; a value outside `(0,1)`; a sum that is not `1` | `back.json:preset-frame: allocation for "profile-flag" is 0 - an arm nobody is assigned is not an arm` |

Notes on the semantics that are easy to get wrong:

- **`until` is the experiment's clock, reusing the entry clock.** A passed `until` with no decision is already a `back-dates` finding for an entry; for an experiment the same fact has a different consequence (two products live at once), so it gets its own message - the tool's rule that a finding names the thing a reader has to act on.
- **The "current version" question.** `back-arm-winner` needs to know the project's version to say "the loser is still live at 2.1.0". Entries already answer the related question ("until passed") without a version by comparing against the project's own version from `package.json`, or against `--today`/`--at`. The gate uses the same source the `back-dates` gate uses; no new input.
- **`allocation` is required, not optional.** An experiment with no recorded split is an experiment nobody can reproduce, and 100/0 is not a split - the gate refuses `0` and `1` rather than letting a permanent switch wear the name.

## 7. Verbs

No new verb. The nine keep their contract; five of them learn about experiments:

| verb | what it does with experiments |
| --- | --- |
| `check` | runs the five gates above with the seven; findings sorted by place then gate, as now |
| `plan` | adds an "experiments due" section: each experiment whose `until` has passed with no winner, and what blocks it (a live loser with a proof, a missing decision, an allocation that was never 50/50) |
| `trace <id>` | for an experiment id: both arms, their entries, their proofs, the switch line, the tombstone if one arm is already retired, and any other annotation of either arm id in the tree |
| `retire <id>` | for an experiment id: refuses unless a winner is recorded, then retires the losing arm and writes its tombstone - the same refusal rule as an entry ("a proof still exercises it") applied to the loser's proof |
| `page` | one "Experiments" table after the entries table: id, hypothesis, arms with allocation, until, winner. The page is content-tested, so the generated page carries the table or the gate says which page lost it |
| `fixtures` | unchanged; an arm's own `fixtures` materialize as they do today (probed 2026-12-20 with `pypi:six==1.16.0`: no receipt is a finding, materializing writes a digest, the check goes green) |
| `drift` | unchanged in this slice; see open question 2 |
| `release` | a version named as an experiment's `until` must have the loser gone and the winner named in the changelog entry for that version - the announcement rule the tool already applies to a retirement, extended by one cross-check |

## 8. Determinism, and the honest limit

The tool can judge:

- both arms exist, are live, are distinct entries, and carry distinct proofs;
- exactly one place reads the split, and that place says so on the line;
- the split was declared, is not 0/100, and sums to one;
- a winner was chosen by a recorded decision, and the loser is gone by the deadline.

The tool cannot judge:

- that an arm's proof asserts the right thing (it cannot read assertions - the same limit `back-proof` already states; a proof may pass and exercise nothing);
- that the split is *stable* for a given unit across runs (a `bucket()` that hashes the clock is deterministic as a function and useless as an experiment). The honest form is a fixture that assigns the same unit twice and asserts the same arm - the "run it twice and compare" shape `verify` already uses;
- that the 50/50 was done before the data was read, or that the metric was chosen before the winner (that is `decision`'s job, with `approver`, and it is a record, not a proof).

Stating these here is the point: an experiment gate that claimed to judge significance would be the exact defect this tool exists to catch - a green check that does not judge the tree.

## 9. Two consumers, one shape

**The game (dhaupin/synmergia).** Synmergia is a Godot MMORPG whose content graph is a tresridge declaration: `game/data/relations.json` carries 58 families including `content_packs` (`ContentPackData`), `acts` (`ActProfile`) and `balance`, and - after the fix in synmergia#380 - lints clean at 1298 records and 2525 edges.

It already runs an A/B with no record of it. `labs/TASKS.md` states the law as *"`SkinMerge.enabled()` is the ONE reader ... keeps `SYN_SKIN_MERGE=1/0` as a native A/B override"*: two arms (the quality-tier fold on by default, and the override off), one switch, and no hypothesis, no metric, no deadline and no winner anywhere in the tree. That is the exact artefact this PRD records - and it is `split: switched`, which is why the field in section 4 exists.

The same audit found the registry's own lesson in the game's declaration: `relations.json` carried three undeclared `_id` fields (a zone reference, a loot-table reference, and a band index typed `Array[int]`), a dead `npc_offerings.dialogue_id` edge for records that no longer carry the field, and a `note` key on 13 curated rows that tresridge's next release refuses as an unread key - a derived file one minor away from red, with no lane running its `--check`. Two arms are not the only thing that can live past its record; a declaration can too. A game A/B is the same two-arms shape at the content level - two content packs both loadable, two act curves both reachable, two balance tables both served - with the switch being the content gate that picks one. The arms are real entries in a `back.json` beside the declaration, the proofs are the headless tests that exercise each pack, and the switch line is the loader that reads the pack id. A shipped game also has a permanent-legacy problem this tool models directly: old save shapes, old content ids, and old client builds that must keep loading for one more season.

**The library (tresridge, coreforge, backstruct itself).** `--profile` versus `--preset`, `lint` versus `audit`, two docs nav shapes, two flag spellings both accepted - every one of those is two arms with a winner that a maintainer already knows and has not written down. The record's value is that the next maintainer can find out without reading the diff history.

That the same five gates serve both is the evidence that the model is right: an experiment is not a game concept or a web concept, it is *two live variants and a deadline*, and that is what the registry already stores.

## 10. Spec and versioning

SPEC 1 section 9: *additive optional fields are 1.x; any change to a required field, a kind, a gate's semantics or an exit code is 2.0.*

This is **additive under spec 1**: `experiments` is a new optional array, no existing field changes meaning, no kind is added, no gate is redefined, and a `spec: 1` tree that does not use it stays byte-identically green. The five new gates are new rejections over a new opt-in surface, which is what "additive" means here. Therefore:

- `spec` stays `1`; SPEC gains a section 10 ("Experiments") marked 1.x-additive; `docs/registry.md` gains the array.
- The **tool** takes a minor bump (1.1.x -> 1.2.0): new fields, new gates, new annotation form.
- Two ordering constraints the family enforces and this feature has to respect:
  1. **The vocabulary gate reads sections.** Every refusal code in `packs/public/backstruct-relations/refusals.json` cites a SPEC section, and `check-vocabulary` refuses a code that cites a heading nobody wrote. So the SPEC section must land in the same change as the codes, or the gate reds the branch - which is the gate working.
  2. **The counts are gate-checked, in seven places.** `tests/content.test.cjs` derives the gate count from the `add('<code>'` literals in the source (the `back-` prefix - `bundle-`, `drift-` and `release-` are other verbs' findings, so they are excluded) and asserts the word in: `README.md`, `site.config.js`, `web/src/site.config.js`, every `web/src/shared/*.md`, the `Home.jsx` chips, the help line (`check   the seven gates; exit 1 on findings`) and the docs prose. Adding five gates moves all of them in one change, or the branch is red - which is the count gate doing its job.

If arms ever become a *kind* instead of an entry referenced by an experiment, that is 2.0, and it should not: a kind change would make every arm a compatibility record even when it is simply the product.

## 11. Non-goals

- **No assignment service.** The tool stores the split's shape, not the bucketing. No user ids, no cookies, no storage of who got what.
- **No metrics.** No collection, no aggregation, no significance testing, no dashboards. `metric` names the measure; the data lives where it already lives.
- **No scheduled execution.** `check` is a gate, not a daemon; "the experiment ends" is a date in a file, and the plan names what still blocks the ending.
- **No multi-arm (A/B/C).** Two is the shape: the gates and `retire` are written against a pair, and a third arm is a second experiment that shares an arm - refused by `back-arm-pair` on purpose, so "which one won" never becomes a ranking with no decision attached.
- **No remote arms.** An arm is code in this tree with a proof in this tree, for the same reason a proof cannot be a URL.

## 12. Acceptance criteria

A conforming implementation ships with:

1. **Conformance fixtures**, one per gate: a registry that must fail each of the five, and one that must pass with a live experiment and one with a decided experiment. No partial credit, per SPEC 1 section 8.
2. **Mutation probes recorded in the labs log.** Each gate disabled by hand must red exactly the fixture that names it - the round-65 lesson: a test that reads the neighbouring run's output is a gate that judges nothing.
3. **One real experiment in this repo or in the first consumer.** A shipped feature with no live experiment proves the gates accept the field, not that they describe a tree.
4. **Docs**: SPEC section 10, `docs/registry.md` (the array and every field), `docs/cli.md` (what each verb does with an experiment), the refusal vocabulary with sections, and the gate/verb counts.
5. **The page** renders the experiments table, and the content gate (permalink, description, one H1, body floor) sees it.
6. **`plan` names a blocked experiment** and `retire` refuses one without a winner, with the message shape in section 6 - both are the "refuses for the right reason" half of the contract.

## 13. Open questions

1. **Should the losing arm's entry require `replace` to name the winner?** It reads well (`replace: "preset-flag"`), but the winning arm's `what` is a flag name, not an id, so the two names do not line up. Proposal: the experiment's `winner` is the link; `replace` stays the user-facing successor as today.
2. **Should `drift` compare an experiment's `until`/`winner` with a state document?** The enterprise half (SPEC 1 section 7) exists for auditors; an experiment's decision is exactly the kind of record a state document would carry. Deferred: no consumer has asked.
3. **Is `allocation` per-experiment or per-arm?** Per-experiment keeps the two numbers in one place, where a sum can be checked. Per-arm would put each arm's share on its entry, but then a single register would have to read two entries to know whether they still add up. Proposal: per-experiment.
4. **What does `page` do with a decided experiment?** Proposal: it stays in the table with its winner and the version it ended, because the table's job is to answer "why did this change" as much as "what is live".

## 14. Sequence

Backlog, after 1.1.0 ships and after the current audit rounds stop finding things in the existing seven gates. The first slice is deliberately the smallest that is honest: `experiments` + `back-arm-pair` + `back-arm-switch` + the annotation, with `plan`/`trace`/`retire` extended in the same change because a record nobody can act on is a list, not a registry. Allocation, winner and release cross-checks follow as a second slice, because they only mean something once one real experiment exists to judge.
