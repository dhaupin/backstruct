// One command for the whole relation lint: project back.json into a record
// tree, then let tresridge judge it with this pack. CI and a local run call
// the same thing, so the lane cannot drift from what a contributor runs.
//
// Usage: node packs/public/backstruct-relations/lint.mjs [back.json] [--json]

import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const repo = resolve(here, '../../..')
const args = process.argv.slice(2)
const registry = args.find((a) => !a.startsWith('-')) ?? join(repo, 'back.json')
const json = args.includes('--json')

const cli = join(repo, 'node_modules/tresridge/bin/cli.mjs')
const tree = mkdtempSync(join(tmpdir(), 'backstruct-relations-'))

// The `section` a code names is a claim about where its law is written. The
// tables regenerate from this file, so a code pointed at a section nobody
// wrote regenerates cleanly and cites nothing: `section: no-such-profile` and
// `section: 15` both passed every gate until this read SPEC.md's headings.
const checkVocabulary = () => {
  const headings = [...readFileSync(join(repo, 'SPEC.md'), 'utf8').matchAll(/^## (\d+)\./gm)].map((m) => m[1])
  if (headings.length < 5) die(`SPEC.md carries ${headings.length} numbered heading(s) - the section scan found almost nothing`)
  const vocabFile = join(here, 'refusals.json')
  let codes
  try {
    codes = JSON.parse(readFileSync(vocabFile, 'utf8')).codes
  } catch (e) {
    die(`packs/public/backstruct-relations/refusals.json: ${e instanceof SyntaxError ? `is not JSON (${e.message})` : `cannot be read (${e.code ?? e.message})`} - the section scan would judge nothing`)
  }
  if (!codes.length) die('refusals.json carries no codes - the vocabulary scan found nothing')
  const problems = []
  for (const { code, section } of codes) {
    if (section === 'profile') continue
    if (!headings.includes(String(section))) problems.push(`${code}: section ${JSON.stringify(section)} is not a heading in SPEC.md (it has ${headings.join(', ')}); a code outside the numbered sections says "profile"`)
  }
  if (problems.length) die(`${problems.length} code(s) cite a section that does not exist:\n  ${problems.join('\n  ')}`)
}

const die = (message) => {
  console.error(`backstruct-relations: ${message}`)
  process.exit(1)
}

const step = (argv) => {
  const out = spawnSync(process.execPath, argv, { stdio: 'inherit', cwd: repo })
  return out.status ?? 1
}

try {
  checkVocabulary()
  let status = step([join(here, 'project.mjs'), registry, tree])
  if (status !== 0) process.exit(status)

  status = step([
    cli, 'lint', tree,
    '--decl', `${tree}.relations.json`,
    '--reader', join(here, 'reader.mjs'),
    '--packs', join(repo, 'packs', 'public'),
    ...(json ? ['--json'] : []),
  ])
  process.exit(status)
} finally {
  rmSync(tree, { recursive: true, force: true })
  rmSync(`${tree}.relations.json`, { force: true })
}
