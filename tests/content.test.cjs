// The docs are part of the contract: a verb nobody documented and a finding
// nobody can look up are both a claim the tool makes without a page behind it.
// These cases read the shipped files, so they fail on the commit that adds a
// verb or a code, not on the release that ships it undocumented.

const test = require('node:test')
const assert = require('node:assert')
const { readFileSync, readdirSync, statSync, rmSync, mkdtempSync, writeFileSync, mkdirSync } = require('node:fs')
const { spawnSync } = require('node:child_process')
const { tmpdir } = require('node:os')
const { join, dirname } = require('node:path')
const { execFileSync } = require('node:child_process')

const ROOT = join(dirname(__filename), '..')
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8')

const help = execFileSync(process.execPath, [join(ROOT, 'bin', 'backstruct.mjs'), '--help'], { encoding: 'utf8' })

/** Every verb the help advertises, in the order it lists them. */
const verbs = [...help.matchAll(/^ {2}([a-z]+)(?: <[^>]+>)? {2,}\S/gm)].map((m) => m[1])

const docs = readdirSync(join(ROOT, 'docs'))
  .filter((f) => f.endsWith('.md'))
  .map((f) => ({ file: `docs/${f}`, text: read(`docs/${f}`) }))
const prose = docs.map((d) => d.text).join('\n')

/** Every finding code the tool can emit. */
const source = read('bin/backstruct.mjs')
const codes = [...new Set([...source.matchAll(/add\('([a-z-]+)'/g)].map((m) => m[1]))].sort()

test('every verb in the help has a line in the docs', () => {
  assert.ok(verbs.length >= 8, `the help listed ${verbs.length} verbs - the parser read nothing`)
  const missing = verbs.filter((v) => !new RegExp(`backstruct ${v}\\b|\`${v}\``).test(prose))
  assert.deepEqual(missing, [], `undocumented verbs: ${missing.join(', ')}`)
})

test('every finding code is documented, and the gates page names the whole set', () => {
  assert.ok(codes.length >= 14, `the parser found ${codes.length} codes`)
  const missing = codes.filter((c) => !prose.includes(c))
  assert.deepEqual(missing, [], `undocumented codes: ${missing.join(', ')}`)
  const gates = read('docs/gates.md')
  const absent = codes.filter((c) => !gates.includes(c))
  assert.deepEqual(absent, [], `codes the gates page does not name: ${absent.join(', ')}`)
})

test('a JSON example in the docs is the shape the tool prints', () => {
  // A fenced JSON block is a claim about `--json` output, and nothing read them:
  // docs/gates.md could say `"message"` where the tool prints `"msg"` and all 285
  // tests stayed green. Each published shape is compared with a run of this build.
  const flat = (o, at = '', out = []) => {
    out.push(at || '.')
    if (Array.isArray(o)) for (const v of o) flat(v, at + '[]', out)
    else if (o && typeof o === 'object') for (const k of Object.keys(o)) flat(o[k], at ? `${at}.${k}` : k, out)
    return out
  }
  const shape = (o) => [...new Set(flat(o))].sort().join(', ')

  const scratch = mkdtempSync(join(tmpdir(), 'backstruct-docs-'))
  mkdirSync(join(scratch, 'tests'))
  writeFileSync(join(scratch, 'package.json'), '{ "name": "scratch", "version": "2.0.0" }\n')
  writeFileSync(join(scratch, 'tests', 'gone.test.cjs'), '// the old path\n')
  writeFileSync(join(scratch, 'back.json'), JSON.stringify({
    spec: 1, project: 'scratch', untilScheme: 'semver', scan: [{ glob: 'bin/**/*.mjs', comment: '//' }],
    entries: [{ id: 'gone-flag', kind: 'surface', what: '--gone', owner: '@a', since: '1.0.0', until: '1.9.0', proof: 'tests/gone.test.cjs', replace: '--new', why: 'replaced' }],
  }, null, 2))

  const run = (...args) => {
    const r = spawnSync(process.execPath, [join(ROOT, 'bin', 'backstruct.mjs'), ...args, '--json'], { encoding: 'utf8' })
    return { status: r.status, body: JSON.parse(r.stdout) }
  }
  const report = run('check', '--root', scratch)
  // Two classes of refusal are published in the docs - a usage refusal (exit 2) and a
  // refusal the tree caused (exit 1) - so both are reproduced rather than assumed.
  const usage = run('check', '--root', join(scratch, 'nowhere'))
  const tree = run('retire', 'gone-flag', '--version', '2.0.0', '--root', scratch)
  rmSync(scratch, { recursive: true, force: true })
  const refusals = [usage, tree]
  assert.deepEqual(refusals.map((r) => r.status).sort(), [1, 2], 'the two refusal classes were meant to exit 1 and 2')
  assert.equal(report.body.ok, false, 'the scratch tree was meant to produce one finding')
  assert.ok(report.body.findings.length >= 1, 'the scratch tree was meant to produce findings')

  let saidReport = 0
  let saidRefusal = 0
  for (const { file, text } of docs) {
    for (const [, body] of text.matchAll(/```json\n([\s\S]*?)\n```/g)) {
      let said
      try { said = JSON.parse(body) } catch { continue } // a fragment, not a shape claim
      if (said && said.findings) {
        assert.equal(shape(said), shape(report.body), `${file} publishes a check shape the tool does not print`)
        for (const f of said.findings) assert.ok(codes.includes(f.gate), `${file} publishes a finding from gate \`${f.gate}\`, which the tool cannot emit`)
        saidReport++
      }
      if (said && said.ok === false && said.error) {
        for (const r of refusals) assert.equal(shape(said), shape(r.body), `${file} publishes a refusal shape the tool does not print`)
        assert.ok(refusals.some((r) => r.status === said.error.code), `${file} publishes error.code ${said.error.code}, and no refusal class of this build exits ${said.error.code}`)
        assert.equal(typeof said.error.message, 'string', `${file} publishes a refusal with no message`)
        saidRefusal++
      }
    }
  }
  assert.ok(saidReport, 'no docs page publishes the check report shape')
  assert.ok(saidRefusal, 'no docs page publishes the refusal shape')
})

test('every file under tests/ is one the runner picks up', () => {
  // `npm test` is `node --test tests/*.test.cjs`, and the glob is the only reach a
  // suite has: `tests/gates.mjs` would sit in the tree, pass when run by hand, and
  // never execute in any lane. The naming is the gate, so a file that is not a suite
  // says so in its own header.
  const scripts = JSON.parse(read('package.json')).scripts
  const glob = /\.test\.cjs$/;
  assert.match(scripts.test, /tests\/\*\.test\.cjs/, 'the test script no longer runs the glob this test reads')
  const strays = readdirSync(join(ROOT, 'tests'))
    .filter((f) => !glob.test(f))
    .filter((f) => !/test-reach:\s*allow/.test(read(`tests/${f}`)))
  assert.deepEqual(strays, [], `tests/ files the runner never picks up: ${strays.join(', ')} - rename to *.test.cjs or declare \`test-reach: allow\``)
})

test('a shape the docs quote is the shape the code enforces', () => {
  // docs/registry.md and docs/what.md quote the id rule as `^[a-z][a-z0-9-]{2,40}$`.
  // The prose could say {2,30} while the loader accepted forty characters, and every
  // test passed: a reader who trusted the page would rename an id the tool allows.
  const quoted = new Set([...prose.matchAll(/`(\^[^`]*\$)`/g)].map((m) => m[1]))
  assert.ok(quoted.size >= 1, 'no regex shape found in the docs - the parser read nothing')
  const enforced = new Set([...source.matchAll(/\/(\^[^/\n]*\$)\//g)].map((m) => m[1]))
  const unenforced = [...quoted].filter((q) => !enforced.has(q))
  assert.deepEqual(unenforced, [], `the docs quote shapes the code does not enforce: ${unenforced.join(', ')}`)
})

const CLAIM = /(\w+) gates(?:,| and) (\w+) verbs/g

test('the tagline counts the gates and the verbs it has', () => {
  // "seven gates, eight verbs" was true before `verify` landed and stayed on the
  // landing page and the README: a count nobody computed.
  const words = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 }
  const gateCount = codes.filter((c) => c.startsWith('back-')).length
  const num = (w) => words[w] ?? (/^\d+$/.test(w) ? Number(w) : null)
  // The identity and the shared prose carry the same two numbers, and neither is
  // in front of the count above: the description is the meta description of every
  // page, so "seven gates" outlived the eighth gate there while the docs were
  // corrected. Both spellings are claims - `seven gates, nine verbs` and
  // `seven gates and nine verbs` - and the docs are generated from
  // `web/src/shared/`, so both copies are read.
  const counted = [
    ...prose.matchAll(CLAIM),
    ...read('README.md').matchAll(CLAIM),
    ...read('site.config.js').matchAll(CLAIM),
    ...read('web/src/site.config.js').matchAll(CLAIM),
    ...readdirSync(join(ROOT, 'web', 'src', 'shared'))
      .filter((f) => f.endsWith('.md'))
      .flatMap((f) => [...read(`web/src/shared/${f}`).matchAll(CLAIM)]),
  ]
  const claims = counted.filter(([, g, v]) => num(g) !== null && num(v) !== null)
  assert.ok(claims.length >= 6, `found ${claims.length} taglines to check`)
  for (const [whole, g, v] of claims) {
    assert.equal(num(g), gateCount, `${JSON.stringify(whole)}: the tool runs ${gateCount} gates`)
    assert.equal(num(v), verbs.length, `${JSON.stringify(whole)}: the help lists ${verbs.length} verbs`)
  }
  // The help says it too: `check   the seven gates; exit 1 on findings` is the
  // first line a reader sees, and the eighth gate would have left it naming seven.
  const helpCount = /check {2,}the (\w+) gates/.exec(help)
  assert.ok(helpCount, 'the help does not say how many gates `check` runs')
  assert.equal(num(helpCount[1]), gateCount, `the help says "the ${helpCount[1]} gates", the tool runs ${gateCount}`)

  // The landing states the same two numbers as chips.
  const word = (n) => Object.keys(words).find((w) => words[w] === n)
  const home = read('web/src/pages/Home.jsx')
  for (const [n, thing] of [[gateCount, 'gates'], [verbs.length, 'verbs']]) {
    assert.match(home, new RegExp(`>${word(n)} ${thing}<`), `the landing says "${word(n)} ${thing}", the tool has ${n}`)
  }
})

test('the CLI page description enumerates every verb, not the ones it shipped with', () => {
  // `verify` landed, the body of the page grew a row for it, and the front-matter
  // description - the line a search result and the sidebar show - kept the old
  // eight. A description that enumerates is a claim, and this one is the page's
  // subject, so it names the whole set or it lies about the size of it.
  const front = /^---\n([\s\S]*?)\n---/m.exec(read('docs/cli.md'))?.[1] ?? ''
  const description = /^description:\s*(.*)$/m.exec(front)?.[1] ?? ''
  assert.ok(description.length > 20, 'the CLI page carries no description')
  const missing = verbs.filter((v) => !new RegExp(`\\b${v}\\b`).test(description))
  assert.deepEqual(missing, [], `the CLI page description omits: ${missing.join(', ')}`)
})

test('every docs URL a refusal prints is the one the site declares', () => {
  // The docs host moved once - `docs.backstruct.pages.dev` answered 404 for every
  // path - and the tool kept printing it from three hardcoded strings. A hint that
  // lands on a 404 is worse than no hint, and nothing compared the two.
  const declared = /docs:\s*\{[\s\S]*?url:\s*'([^']+)'/.exec(read('site.config.js'))?.[1]
  assert.ok(declared, 'site.config.js declares no docs.url')
  const source = read('bin/backstruct.mjs')
  const urls = [...source.matchAll(/https:\/\/docs\.[^\s'"`)]+/g)].map((m) => m[0])
  assert.ok(urls.length >= 2, `found ${urls.length} docs URLs in the tool`)
  const stray = urls.filter((u) => !u.startsWith(`${declared}/`))
  assert.deepEqual(stray, [], `docs URLs the site does not serve: ${stray.join(', ')}`)
})

test('no shipped link points at a host the deploy does not serve', () => {
  // `docs.backstruct.pages.dev` is a Pages subdomain that answers 404 for every
  // path. A markdown link to it is a reader who cannot get where they were sent;
  // prose that names it as history is fine, so this reads link targets only.
  const files = ['README.md', 'CHANGELOG.md', ...docs.map((d) => d.file)]
  const bad = []
  for (const f of files) {
    for (const m of read(f).matchAll(/\]\((https:\/\/[^)\s]+)\)/g)) {
      if (/\.pages\.dev/.test(m[1])) bad.push(`${f}: ${m[1]}`)
    }
  }
  assert.deepEqual(bad, [], `links to a 404 host: ${bad.join(', ')}`)
})

test('every internal link lands on a page this site publishes', () => {
  // A root-relative link is the site's own: if no page carries that permalink the
  // reader gets a 404, and neither the Jekyll build nor any gate noticed. An
  // anchor is the same claim about a heading, on this page or on another.
  const base = /^baseurl:\s*(\S+)/m.exec(read('docs/_config.yml'))?.[1]
  assert.ok(base, 'docs/_config.yml declares no baseurl')
  const slug = (h) => h.trim().toLowerCase()
    .replace(/`([^`]*)`/g, '$1')
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/^-+|-+$/g, '')
  const permalink = (file, text) => {
    const declared = /^permalink:\s*(\S+)/m.exec(text)?.[1]
    const stem = declared ?? file.replace(/^docs\//, '').replace(/\.md$/, '')
    return `/${stem.replace(/^\/+|\/+$/g, '')}/`
  }
  const headings = (text) => new Set([...text.matchAll(/^#{1,6}\s+(.*)$/gm)].map((m) => slug(m[1])))
  const pages = new Map(docs.map((d) => [permalink(d.file, d.text), d]))
  const broken = []
  let checked = 0
  let anchored = 0
  for (const { file, text } of docs) {
    const own = permalink(file, text)
    for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      const href = m[1]
      if (/^https?:|^mailto:/.test(href)) continue
      const [raw, anchor] = href.split('#')
      const path = raw.startsWith('{{') ? /'([^']+)'/.exec(raw)?.[1] : raw
      if (path && !path.startsWith('/')) continue
      checked++
      const target = path
        ? (path.startsWith(base) ? (path.slice(base.length) || '/') : path)
        : own
      const key = target.endsWith('/') ? target : `${target}/`
      const page = pages.get(key)
      if (!page) { broken.push(`${file}: ${href} is not a page`); continue }
      if (!anchor) continue
      anchored++
      if (!headings(page.text).has(anchor)) broken.push(`${file}: ${href} names no heading`)
    }
  }
  assert.ok(checked >= 20, `read ${checked} internal links - the parser matched almost nothing`)
  assert.ok(anchored >= 1, 'no link carries an anchor - the heading half of this test judged nothing')
  assert.deepEqual(broken, [], `links that land nowhere: ${broken.join(', ')}`)
})

test('every command the docs show is one the CLI parses', () => {
  // The docs carry commands as the reader will type them, and nothing ran them:
  // a typo'd flag and a bundle written into the tool's own cache both shipped.
  const known = new Set([...help.matchAll(/^ {2}(--[a-z-]+|-[a-z])\b/gm)].map((m) => m[1]))
  assert.ok(known.size >= 10, `the help listed ${known.size} flags - the parser read nothing`)
  const writes = new Set(['--evidence', '--md', '--html'])
  const problems = []
  for (const { file, text } of docs) {
    text.split('\n').forEach((line, i) => {
      const m = /^\s*(?:npx )?backstruct ([a-z]+)(\s.*)?$/.exec(line)
      if (!m || !verbs.includes(m[1])) return
      const words = (m[2] ?? '').replace(/\s+#.*$/, '').match(/"[^"]*"|\S+/g) ?? []
      for (let j = 0; j < words.length; j++) {
        const w = words[j]
        if (w === '--') break
        if (!w.startsWith('--')) continue
        const name = w.split('=')[0]
        if (!known.has(name)) problems.push(`${file}:${i + 1}: ${name} is not a flag the CLI knows`)
        const value = (w.includes('=') ? w.slice(w.indexOf('=') + 1) : words[j + 1] ?? '').replace(/"/g, '')
        if (writes.has(name) && value.startsWith('.backstruct')) problems.push(`${file}:${i + 1}: ${name} ${value} points a write at the tool's own cache`)
      }
    })
  }
  assert.deepEqual(problems, [])
})

test('every lane CI runs is one the local battery runs', () => {
  // CI failed on `coreforge sync --check` while `npm run gates` passed: the
  // battery ran a different set of steps, so a green local run said nothing
  // about the derived surfaces. It is the second time a lane and the battery
  // disagreed, so the parity is a gate now.
  const ci = read('.github/workflows/test.yml')
  const scripts = JSON.parse(read('package.json')).scripts
  // A script that calls another script runs that script: compare the commands.
  const expand = (cmd) => cmd.replace(/npm run (\S+)/g, (m, name) => scripts[name] ?? m)
  const local = `${expand(scripts.gates)}\n${expand(scripts.test)}`
  // A lane that installs a tool over the network or needs another toolchain is
  // not the battery's to run.
  const elsewhere = [/crashtest/, /eyestruct/, /npm install/, /prefix web/, /jekyll/, /^cd docs/]
  const lanes = [...ci.matchAll(/^ {8}run: (.+)$/gm)].map((m) => m[1].trim())
    .filter((cmd) => cmd !== '|' && !elsewhere.some((re) => re.test(cmd)))
    .map((cmd) => cmd
      .replace(/^npx --no-install /, '')
      .replace(/^npm test$/, () => scripts.test)
      .replace(/^npm run (\S+)$/, (_, name) => scripts[name] ?? name))
    .map(expand)
  assert.ok(lanes.length >= 6, `read ${lanes.length} lanes from the workflow`)
  for (const lane of lanes) {
    assert.ok(local.includes(lane), `CI runs ${JSON.stringify(lane)}, the local battery does not: ${JSON.stringify(scripts.gates)}`)
  }
  // The other direction, which the substring check above cannot see: the local
  // battery runs `coreforge check --all` and CI ran the default tier, so 11
  // gates - ACTION PINS among them, the one that refuses an action pinned to a
  // moving tag - were judged on a laptop and never in the lane that merges.
  const checkLane = lanes.find((l) => /coreforge check/.test(l))
  assert.ok(checkLane, 'CI runs no coreforge check lane')
  assert.ok(/--all/.test(checkLane), `CI runs ${JSON.stringify(checkLane)} without --all, so the opt-in tier is unjudged there`)
})

test('the README status names the version the manifest has', () => {
  // A release bumps the manifest; the status line kept the version it shipped
  // with, so the README announced a release three patch versions behind.
  const at = JSON.parse(read('package.json')).version
  const claim = /Status: \*\*implemented, v(\d+\.\d+\.\d+)\.\*\*/.exec(read('README.md'))
  assert.ok(claim, 'the README has no status line to check')
  assert.equal(claim[1], at, `the README says v${claim[1]}, package.json says ${at}`)
})

test('every flag and verb in the help has a row in the CLI table', () => {
  // cli.md is the reference a reader lands on: a flag that exists and has no
  // row there is documented only by `--help`.
  const cli = read('docs/cli.md')
  const flags = [...help.matchAll(/^ {2}(--[a-z-]+)/gm)].map((m) => m[1])
  assert.ok(flags.length >= 15, `the help listed ${flags.length} flags - the parser read nothing`)
  for (const f of flags) assert.ok(cli.includes(`| \`${f}`), `${f} has no row in docs/cli.md`)
  for (const v of verbs) assert.ok(cli.includes(`| \`${v}\``), `${v} has no row in docs/cli.md`)
  // The other direction, which nothing judged: a row for a flag the parser does not
  // know is a documented surface that does not exist. A reader who trusts the table
  // types it and gets a usage error, and the help->table direction cannot see it -
  // `--ghost-flag` sat in the table with every test green.
  const known = new Set(flags)
  const rows = [...new Set([...cli.matchAll(/^\| `(--[a-z-]+)[^`]*`/gm)].map((m) => m[1]))]
  assert.ok(rows.length >= 15, `the table carries ${rows.length} flag rows - the scan read nothing`)
  const ghosts = rows.filter((f) => !known.has(f))
  assert.deepEqual(ghosts, [], `rows for flags the CLI does not know: ${ghosts.join(', ')}`)
  const verbRows = [...new Set([...cli.matchAll(/^\| `([a-z-]+)` \|/gm)].map((m) => m[1]))]
    .filter((v) => !/^(verb|flag)$/.test(v))
  const ghostVerbs = verbRows.filter((v) => !verbs.includes(v) && !known.has(v))
  assert.deepEqual(ghostVerbs, [], `rows for verbs the CLI does not know: ${ghostVerbs.join(', ')}`)
})

test('no docs source carries a BOM or CRLF, and no page leaks its frontmatter into the body', () => {
  // A UTF-8 BOM on a shared source is invisible in every editor and defeats the
  // frontmatter parse: sync then prints the YAML block into the page body and
  // drops nav_order, while sync:check agrees with the broken derivation because
  // it compares against the same run. Probed by prefixing web/src/shared/why.md.
  const sources = [
    ...readdirSync(join(ROOT, 'web/src/shared')).filter((f) => f.endsWith('.md')).map((f) => `web/src/shared/${f}`),
    ...readdirSync(join(ROOT, 'docs')).filter((f) => f.endsWith('.md')).map((f) => `docs/${f}`)
  ]
  assert.ok(sources.length >= 10, `read ${sources.length} source file(s) - the walk found almost nothing`)

  const bytes = sources.filter((rel) => {
    const b = readFileSync(join(ROOT, rel))
    return b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf
  })
  assert.deepEqual(bytes, [], `carries a UTF-8 BOM: ${bytes.join(', ')}`)
  const crlf = sources.filter((rel) => readFileSync(join(ROOT, rel), 'latin1').includes('\r\n'))
  assert.deepEqual(crlf, [], `carries CRLF line endings: ${crlf.join(', ')}`)

  // A latin-1 byte pasted into a UTF-8 page is published as U+FFFD and no
  // editor shows it: the round trip through a string is how you see it.
  const mojibake = sources.filter((rel) => {
    const b = readFileSync(join(ROOT, rel))
    return !Buffer.from(b.toString('utf8'), 'utf8').equals(b)
  })
  assert.deepEqual(mojibake, [], `is not valid UTF-8: ${mojibake.join(', ')}`)

  // The second half: a page sync generated must have consumed its frontmatter.
  const generated = [...readdirSync(join(ROOT, 'docs')).filter((f) => f.endsWith('.md'))]
    .map((f) => [`docs/${f}`, read(`docs/${f}`)])
    .filter(([, text]) => text.includes('GENERATED by coreforge sync'))
  assert.ok(generated.length >= 3, `read ${generated.length} generated page(s) - the marker moved`)
  const leaked = generated
    .filter(([, text]) => text.startsWith('\uFEFF') || /^title: /m.test(text.split(/\n---\n/).slice(1).join('\n---\n')))
    .map(([rel]) => rel)
  assert.deepEqual(leaked, [], `frontmatter leaked into the body: ${leaked.join(', ')}`)
})

test('every docs page publishes a title, a description and a body under its own H1', () => {
  // An emptied page is invisible to the link walk when nothing anchors into it:
  // docs/back.md carries 182 words and no inbound anchor, so it could publish
  // blank with every gate green. The nav gates prove a page exists, never that
  // it says anything.
  const pages = readdirSync(join(ROOT, 'docs')).filter((f) => f.endsWith('.md'))
  assert.ok(pages.length >= 15, `read ${pages.length} page(s) - the walk found almost nothing`)

  const problems = []
  for (const file of pages) {
    const text = read(`docs/${file}`)
    const [, meta = '', ...rest] = text.split(/^---$/m)
    const body = rest.join('---')
    // The generated page quotes every frontmatter value, so a project name that
    // is not a plain YAML scalar still round-trips: the reader follows the quote
    // instead of comparing it to the H1.
    const scalar = (v) => (v && v.startsWith('"') ? JSON.parse(v) : v)
    const title = scalar((meta.match(/^title: (.+)$/m) || [])[1])
    if (!title) problems.push(`docs/${file}: no title`)
    if (!/^description: /m.test(meta)) problems.push(`docs/${file}: no description`)
    const h1 = [...body.matchAll(/^# (.+)$/gm)].map((m) => m[1].trim())
    if (h1[0] !== title) problems.push(`docs/${file}: H1 ${JSON.stringify(h1[0])} is not the title ${JSON.stringify(title)}`)
    const words = body.split(/\s+/).filter(Boolean).length
    if (words < 100) problems.push(`docs/${file}: ${words} word(s) after the frontmatter`)
  }
  assert.deepEqual(problems, [], problems.join('\n  '))
})

test('every announcement is a release the changelog carries', () => {
  // A well-formed post for a version nobody released passed every gate: the
  // discussion check verifies frontmatter, the index row, the row's shape and
  // the newest-first order, and never asks whether the version exists. So
  // `announcing-v9.9.9.md` plus a `staged` row read as a real announcement.
  const released = new Set([...read('CHANGELOG.md').matchAll(/^## \[([0-9.]+)\]/gm)].map((m) => m[1]))
  assert.ok(released.size >= 10, `read ${released.size} released version(s) - the scan found almost nothing`)
  const dir = readdirSync(join(ROOT, 'docs/discussions')).filter((f) => /^announcing-.*\.md$/.test(f))
  assert.ok(dir.length >= 10, `read ${dir.length} announcement(s) - the scan found almost nothing`)
  const version = (text) => /^version:\s*"?([0-9.]+)/m.exec(text)?.[1]

  const phantom = dir.filter((f) => !released.has(version(read(`docs/discussions/${f}`)) ?? ''))
  assert.deepEqual(phantom, [], `announcements for versions the changelog does not carry: ${phantom.join(', ')}`)

  const index = read('docs/discussions/index.md')
  const rows = [...index.matchAll(/^\| \[[^\]]+\]\([^)]+\) \| ([0-9.]+) \|/gm)].map((m) => m[1])
  assert.deepEqual(rows.filter((v) => !released.has(v)), [], 'index rows name a version the changelog does not carry')

  // One release has no post on purpose: 0.1.0 is the schema before the site
  // existed, and it predates the discussion series.
  const unannounced = [...released].filter((v) => v !== '0.1.0' && !rows.includes(v))
  assert.deepEqual(unannounced, [], `releases with no announcement: ${unannounced.join(', ')}`)
})

test('every docs link the landing prints is a docs permalink', () => {
  // The landing's calls to action point at the docs site by slug:
  // `${site.docs.url}/how/`. A docs page renamed under it leaves a 404 behind a
  // button, and nothing read the landing's links at all - the docs link test
  // only walks docs/*.md.
  const permalinks = new Set(docs.map((d) => (/^permalink:\s*(\S+)/m.exec(d.text)?.[1] ?? '').replace(/\/$/, '')).filter(Boolean))
  assert.ok(permalinks.size >= 14, `read ${permalinks.size} docs permalink(s) - the scan found almost nothing`)
  const pages = readdirSync(join(ROOT, 'web/src/pages')).filter((f) => f.endsWith('.jsx'))
  const broken = []
  let links = 0
  for (const file of pages) {
    for (const m of read(`web/src/pages/${file}`).matchAll(/\$\{site\.docs\.url\}\/([a-z-]*)\/?/g)) {
      links += 1
      if (!permalinks.has(m[1])) broken.push(`web/src/pages/${file}: docs url /${m[1]}/ is no page`)
    }
  }
  assert.ok(links >= 2, `found ${links} docs link(s) on the landing - the scan found almost nothing`)
  assert.deepEqual(broken, [], broken.join('; '))
})

test('the receipts the docs quote are the lines the tool prints', () => {
  // `docs/start.md`, `docs/how.md` and `docs/cli.md` quote the PASS line, and
  // `docs/start.md` quotes the finding line. Nothing compared them to a run, so a
  // reworded receipt left every page showing a sentence the tool no longer says.
  const dir = mkdtempSync(join(tmpdir(), 'backstruct-receipt-'))
  try {
    mkdirSync(join(dir, 'lib'))
    writeFileSync(join(dir, 'lib', 'a.js'), 'export const x = 1\n')
    writeFileSync(join(dir, 'package.json'), '{"name":"x","version":"1.0.0"}\n')
    const registry = (entries) => JSON.stringify({
      spec: 1, project: 'x', untilScheme: 'semver', scan: [{ glob: 'lib/**', comment: '//' }], entries, tombstones: [],
    })
    const receipt = (entries) => {
      writeFileSync(join(dir, 'back.json'), registry(entries))
      const r = spawnSync(process.execPath, [join(ROOT, 'bin', 'backstruct.mjs'), 'check'], { cwd: dir, encoding: 'utf8' })
      return { code: r.status, last: r.stdout.trim().split('\n').pop() }
    }
    const clean = receipt([])
    assert.equal(clean.code, 0, clean.last)
    assert.match(clean.last, /^backstruct check: PASS \(.+\)$/)
    const failing = receipt([{ id: 'old-name', kind: 'alias', what: 'oldName', why: 'renamed', owner: 'ana', proof: 'proofs/old.md', since: '1.0.0', until: '2.0.0', resolves: false, replace: 'new-name' }])
    assert.equal(failing.code, 1, failing.last)
    assert.equal(failing.last, 'backstruct check: 1 finding(s) across 1 gate(s)')
    const docs = ['docs/start.md', 'docs/how.md', 'docs/cli.md', 'docs/recipes.md'].map(read).join('\n')
    assert.ok(docs.includes(clean.last), `no page quotes the PASS receipt the tool prints: ${clean.last}`)
    assert.ok(docs.includes(failing.last), `no page quotes the finding receipt the tool prints: ${failing.last}`)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('every page the router renders is a route the build knows', () => {
  // `routes.jsx` renders the SPA and `site.config.js` routes feed the sitemap,
  // the prerender list and the per-page meta. Adding a page to one and not the
  // other shipped a route with no HTML, no sitemap row and no description, and
  // every gate stayed green: nothing compared the two lists.
  const router = [...read('web/src/pages/routes.jsx').matchAll(/\{ path: '([^']+)'/g)].map((m) => m[1]).sort()
  const configFile = read('site.config.js')
  const routesBlock = configFile.slice(configFile.indexOf('\n  routes: ['), configFile.indexOf('\n  notFound:'))
  const config = [...routesBlock.matchAll(/^\s+path: '([^']+)'/gm)].map((m) => m[1]).sort()
  assert.ok(router.length >= 5, `read ${router.length} router path(s) - the scan found almost nothing`)
  assert.deepEqual(router, config, 'routes.jsx and site.config.js routes disagree - a page with no route is prerendered nowhere, a route with no page is a 404 in the sitemap')
  for (const path of config) {
    const at = routesBlock.indexOf(`path: '${path}'`)
    const block = routesBlock.slice(at, routesBlock.indexOf('},', at))
    assert.match(block, /title: '[^']+'/, `${path} carries no title`)
    assert.match(block, /description:\s*\n?\s*'[^']+'/, `${path} carries no description`)
  }
})

test('every docs page is reachable from the nav', () => {
  const nav = read('docs/_data/nav.yml')
  const orphans = docs
    .map((d) => d.file.split('/').pop().replace(/\.md$/, ''))
    .filter((slug) => slug !== 'index' && !new RegExp(`url: /${slug}/`).test(nav))
  assert.deepEqual(orphans, [], `pages no nav entry reaches: ${orphans.join(', ')}`)
})

test('every page the nav lists exists', () => {
  const nav = read('docs/_data/nav.yml')
  const listed = [...nav.matchAll(/url: \/([a-z-]+)\//g)].map((m) => m[1])
  assert.ok(listed.length >= 16, `the nav listed ${listed.length} pages`)
  // A nav entry is a page (`docs/cli.md`) or a collection (`docs/discussions/`,
  // one file per post).
  const isDir = (slug) => { try { return statSync(join(ROOT, 'docs', slug)).isDirectory() } catch { return false } }
  const missing = listed.filter((slug) => !docs.some((d) => d.file === `docs/${slug}.md`) && !isDir(slug))
  assert.deepEqual(missing, [], `nav entries with no page: ${missing.join(', ')}`)
})

test('the web landing names every verb it can be asked about', () => {
  const home = read('web/src/pages/Home.jsx')
  const missing = verbs.filter((v) => !new RegExp(`\\['${v}'|\\b${v}\\b`).test(home))
  assert.deepEqual(missing, [], `verbs the landing never mentions: ${missing.join(', ')}`)
})

test('every gate the tool can emit is named by a test', () => {
  // The docs name the gate ids and the code emits them, so the two agree - but a
  // gate nothing ever makes fire is a green check that judges nothing, and the
  // four that were only exercised through their message text could have stopped
  // firing with the suite still green.
  const emitted = [...new Set([...read('bin/backstruct.mjs').matchAll(/add\('([a-z-]+)'/g)].map((m) => m[1]))]
  assert.ok(emitted.length >= 20, `read ${emitted.length} gate id(s) from the tool - the scan found almost nothing`)
  const named = new Set()
  for (const f of readdirSync(join(ROOT, 'tests')).filter((n) => n.endsWith('.test.cjs'))) {
    for (const m of read(join('tests', f)).matchAll(/\b(back|bundle|drift|release)-[a-z-]+\b/g)) named.add(m[0])
  }
  const unnamed = emitted.filter((g) => !named.has(g))
  assert.deepEqual(unnamed, [], `gates no test names: ${unnamed.join(', ')}`)
})

test('the /back page is what the registry renders today', () => {
  // `docs/back.md` and `back/index.md` are published and generated, and nothing
  // else re-reads them: an entry added to `back.json` left the public page
  // describing an older registry, and `coreforge sync` does not know the file.
  const out = join(ROOT, 'tests', '.page-check.md')
  try {
    execFileSync(process.execPath, [join(ROOT, 'bin', 'backstruct.mjs'), 'page', '--md', out], { cwd: ROOT, encoding: 'utf8' })
    const rendered = readFileSync(out, 'utf8')
    // `--md` writes the Jekyll frontmatter and the default target does not, so the
    // two published surfaces are one render and one render with a head.
    const body = rendered.replace(/^---\n[\s\S]*?\n---\n\n/, '')
    assert.equal(read('docs/back.md'), rendered, 'docs/back.md is stale - run npm run page')
    assert.equal(read('back/index.md'), body, 'back/index.md is stale - run npm run page')
  } finally { rmSync(out, { force: true }) }
})

test('the flags the parser accepts are the flags the help lists', () => {
  // Every flag test above reads the help, so the parser's own tables were never
  // in front of a check: a flag added to VALUE_FLAGS or SWITCH_FLAGS and to
  // nothing else was accepted, undocumented, and 300 tests stayed green.
  const source = [read('bin/backstruct.mjs')].join('')
  const longNames = (label, open = 'new Set([') => {
    const at = source.indexOf(`const ${label} = ${open}`)
    assert.ok(at >= 0, `the parser has no ${label}`)
    const block = source.slice(at, source.indexOf('])', at))
    return [...block.matchAll(/'(-{1,2}[a-z-]+)'/g)].map((m) => m[1])
  }
  const accepted = new Set([...longNames('VALUE_FLAGS'), ...longNames('SWITCH_FLAGS')].filter((f) => f.startsWith('--')))
  assert.ok(accepted.size >= 15, `the parser read ${accepted.size} flag(s) - the scan found almost nothing`)
  const listed = new Set([...help.matchAll(/^ {2}(--[a-z-]+)/gm)].map((m) => m[1]))
  assert.deepEqual([...accepted].filter((f) => !listed.has(f)).sort(), [],
    'flags the parser accepts and the help never lists')
  assert.deepEqual([...listed].filter((f) => !accepted.has(f)).sort(), [],
    'flags the help lists and the parser refuses')

  // Every flag a verb claims must be a flag the parser takes, and the verbs
  // claiming them must be the verbs the help lists.
  const at = source.indexOf('const VERB_FLAGS = {')
  const block = source.slice(at, source.indexOf('\n}', at))
  for (const [, verb, flags] of block.matchAll(/^ {2}([a-z]+): \[([^\]]*)\]/gm)) {
    assert.ok(verbs.includes(verb), `VERB_FLAGS names ${verb}, the help lists ${verbs.join(', ')}`)
    for (const f of [...flags.matchAll(/'([^']+)'/g)].map((m) => m[1])) {
      assert.ok(accepted.has(f), `${verb} claims ${f}, the parser has no such flag`)
      assert.ok(listed.has(f), `${verb} claims ${f}, the help never lists it`)
    }
  }
  // GLOBAL_FLAGS is what "every verb reads" means; a name there that the parser
  // refuses is a flag the usage line promises and nothing accepts.
  for (const f of longNames('GLOBAL_FLAGS').filter((f) => f.startsWith('--'))) {
    assert.ok(accepted.has(f), `GLOBAL_FLAGS names ${f}, the parser has no such flag`)
  }
})

test('the README names the website, the docs, npm, and the org', () => {
  // The four surfaces a reader arrives from - a search, a link in a chat, `npm
  // view`, a colleague's bookmark - and each one has to be reachable from the
  // front page of the repo. A missing one is a gap nobody notices, because the
  // page still renders.
  const readme = read('README.md')
  const surfaces = [
    ['website', 'https://backstruct.creadev.org'],
    ['docs', 'https://docs.creadev.org/backstruct'],
    ['npm', 'https://www.npmjs.com/package/backstruct'],
    ['the org', 'https://creadev.org'],
    ['the repo', 'https://github.com/dhaupin/backstruct'],
  ]
  const missing = surfaces.filter(([, url]) => !readme.includes(url)).map(([name]) => name)
  assert.deepEqual(missing, [], `the README never links: ${missing.join(', ')}`)
})

test('npm and the docs are linked from every menu and footer', () => {
  // The ask, in one place: npm in the web menu, the web footer and the docs
  // footer; the landing and the docs pointing at each other.
  const cfg = read('site.config.js')
  const npm = 'https://www.npmjs.com/package/backstruct'
  assert.match(cfg, /label: 'npm', href: npmUrl/, 'the web menu has no npm entry')
  assert.match(cfg, /nav: \[[\s\S]*?npmUrl/, 'the nav list does not carry the npm URL')
  assert.ok(cfg.includes(`const npmUrl = '${npm}'`), 'site.config.js does not declare the npm URL once')

  const footer = read('web/src/components/Footer.jsx')
  assert.match(footer, /site\.npm/, 'the web footer does not render npm')
  assert.match(footer, /site\.docs\?\.url/, 'the web footer does not link the docs')

  const docsLayout = read('docs/_layouts/default.html')
  assert.match(docsLayout, /site\.npm_url/, 'the docs footer does not render npm')
  assert.match(docsLayout, /site\.site_url/, 'the docs footer does not link the website')

  const docsCfg = read('docs/_config.yml')
  assert.match(docsCfg, /npm_url: https:\/\/www\.npmjs\.com\/package\/backstruct/, 'the docs config carries no npm URL, so the footer renders nothing')
  assert.match(docsCfg, /site_url: https:\/\/backstruct\.creadev\.org/, 'the docs config carries no site URL')

  // Crosslinks both ways: the landing's menu carries the docs root, and the
  // docs menu carries the website.
  assert.match(cfg, /label: 'Docs', href: docsUrl/, 'the web menu does not link the docs')
  // The docs menu renders its Elsewhere links from site.* in the layout: nav.yml
  // is a scanned surface, and an identity literal there fails the brand census.
  assert.match(docsLayout, /<div class="sidebar-title">Elsewhere<\/div>/, 'the docs menu has no Elsewhere group')
  assert.ok(!/https:\/\//.test(read('docs/_data/nav.yml')), 'nav.yml carries a URL literal the census refuses')
})

test('the SPEC counts the verbs the help lists, and names every one', () => {
  // SPEC is the contract. `verify` shipped, the help listed it, the docs page
  // documented it - and section 5 still said "eight verbs" and had no row for
  // it, so the normative document was the one surface that had not caught up.
  const spec = read('SPEC.md')
  const missing = verbs.filter((v) => !new RegExp(`\\bbackstruct ${v}\\b|\`${v}\``).test(spec))
  assert.deepEqual(missing, [], `the SPEC never names: ${missing.join(', ')}`)
  const words = { five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }
  const claim = /(\w+) verbs\*{0,2} \(/.exec(spec)
  assert.ok(claim, 'the SPEC scope names no verb count')
  assert.equal(words[claim[1]], verbs.length, `the SPEC says "${claim[1]} verbs", the help lists ${verbs.length}`)
})
