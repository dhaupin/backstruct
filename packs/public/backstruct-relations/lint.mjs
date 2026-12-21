// One command for the whole relation lint: project back.json into a record
// tree, then let tresridge judge it with this pack. CI and a local run call
// the same thing, so the lane cannot drift from what a contributor runs.
//
// Usage: node packs/public/backstruct-relations/lint.mjs [back.json] [--json]

import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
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

const step = (argv) => {
  const out = spawnSync(process.execPath, argv, { stdio: 'inherit', cwd: repo })
  return out.status ?? 1
}

try {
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
