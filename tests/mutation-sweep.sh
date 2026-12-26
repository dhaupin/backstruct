#!/bin/bash
# test-reach: allow - a sweep, not a suite: `npm test` runs the batteries, this
# runs them once per gate, and the suite would take eight minutes without saying
# anything a green run does not already say.
#
# Every gate in this tool is one `add('<gate>', ...)` call. A gate with no test
# that fails when it stops firing is a check nobody would notice going quiet -
# the exact defect this repo is built to catch, in its own source. This sweep
# silences one gate at a time and runs the batteries under each; a gate whose
# mutation leaves the suite green is uncovered, and the sweep exits 1 naming it.
#
# It works on a copy of the tree (tests hardcode `bin/backstruct.mjs` relative to
# the repo root, so the mutation has to sit where the suites look), never on the
# tree it was run in.
#
#   bash tests/mutation-sweep.sh [--jobs N]
#
# One gate costs one full test run (~80s); four jobs put the whole sweep at about
# eight minutes. Exit 0 when every gate has a covering test, 1 when one does not,
# 2 when the sweep cannot run (a red control, or a patch that did not apply).

set -u

ROOT=$(cd "$(dirname "$0")/.." && pwd)
JOBS=4
while [ $# -gt 0 ]; do
  case "$1" in
    --jobs) JOBS="${2:-4}"; shift 2 ;;
    *) echo "mutation-sweep: unknown argument $1 (it reads --jobs N)" >&2; exit 2 ;;
  esac
done

command -v node >/dev/null || { echo "mutation-sweep: no node on PATH - the batteries are node --test" >&2; exit 2; }

GATES=$(grep -oE "add\('[a-z][a-z0-9-]+'" "$ROOT/bin/backstruct.mjs" | sed "s/^add('//; s/'$//" | sort -u)
if [ -z "$GATES" ]; then
  echo "mutation-sweep: no add('<gate>') calls found in bin/backstruct.mjs - the sweep is reading the wrong file" >&2
  exit 2
fi

WORK=$(mktemp -d "${TMPDIR:-/tmp}/backstruct-sweep-XXXXXX")
trap 'rm -rf "$WORK"' EXIT
cp -a "$ROOT/." "$WORK/"
rm -rf "$WORK/node_modules" "$WORK/.git" "$WORK/.backstruct"

# One guard per `add` definition: the gate named in MUTATE_GATE is dropped, and
# every other finding is untouched, so the run is the real tool minus one check.
node -e '
const fs = require("node:fs")
const p = process.argv[1]
let s = fs.readFileSync(p, "utf8")
const before = s
// Every definition, not the first: `replace` with a string pattern silences one
// `add` and leaves the other two live, so five gates mutating nothing printed a
// clean table - a sweep that measures itself is the defect it exists to find.
const patch = (from, to) => { s = s.split(from).join(to) }
patch("const add = (gate, where, msg) => findings.push({ gate, where, msg })", "const add = (gate, where, msg) => { if (process.env.MUTATE_GATE === gate) return; findings.push({ gate, where, msg }) }")
patch("const add = (gate, msg) => findings.push({ gate, where: statePath, msg })", "const add = (gate, msg) => { if (process.env.MUTATE_GATE === gate) return; findings.push({ gate, where: statePath, msg }) }")
const defs = (before.match(/const add = \(/g) || []).length
const guarded = (s.match(/MUTATE_GATE/g) || []).length
if (!defs || guarded !== defs) { console.error(`mutation-sweep: ${defs} add() definition(s), ${guarded} guarded - the sweep would silence only some gates`); process.exit(2) }
fs.writeFileSync(p, s)
' "$WORK/bin/backstruct.mjs" || exit 2

CONTROL=$(cd "$WORK" && node --test tests/*.test.cjs 2>&1 | grep -E "^. fail [0-9]+$" | awk '{print $3}')
if [ "$CONTROL" != "0" ]; then
  echo "mutation-sweep: the control run has $CONTROL failing test(s) - a red suite cannot judge a mutation" >&2
  exit 2
fi

one() {
  local g="$1" got
  # The summary line is `ℹ fail N`. `✖ failing tests:` also starts with a glyph and
  # the word "fail", so the shape has to end in the count.
  got=$(cd "$WORK" && MUTATE_GATE="$g" node --test tests/*.test.cjs 2>&1 | grep -E "^. fail [0-9]+$" | awk '{print $3}')
  echo "$g $got"
}
export WORK
export -f one

printf '%s\n' "$GATES" | xargs -P "$JOBS" -n 1 bash -c 'one "$1"' _ > "$WORK/results.txt"

UNCOVERED=$(awk '$2 == "0" {print $1}' "$WORK/results.txt" | sort)
SORTED=$(sort "$WORK/results.txt")
echo "$SORTED" | awk '{printf "  %-24s %s test(s) fail when it is silenced\n", $1, $2}'
COUNT=$(printf '%s\n' "$GATES" | wc -l | tr -d ' ')
if [ -n "$UNCOVERED" ]; then
  echo "mutation-sweep: $UNCOVERED is silenced and the suite stays green - nothing tests that gate" >&2
  exit 1
fi
echo "mutation-sweep: PASS ($COUNT gate(s), each silenced by one test at least)"
