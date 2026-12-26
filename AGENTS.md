# AGENTS.md - backstruct

## Identity
- Name: backstruct
- Site: https://backstruct.creadev.org
- Docs: https://docs.creadev.org/backstruct
- Hosts: the family serves a site at `<name>.creadev.org` and its docs at `docs.creadev.org/<name>` (one Pages project, one path per repo). `url` in `site.config.js` is the site origin; `docs.host` + `docs.baseurl` are the docs pair, and their join is `docs.url`. Changing either means `npm run sync`, then a rebuild, because the canonical, the sitemap, `robots.txt`, the Open Graph tags, and the docs footer all derive from them.
- Repo: https://github.com/dhaupin/backstruct

This is a site built on the struct-family shell. `site.config.js` is the one identity file.

## Layout
    site.config.js   the identity (name, url, repo, docs, nav, theme, robots, apps)
    web/             the landing (React + prestruct); `npm run build` prerenders to web/dist
    docs/            the Jekyll docs (the freestruct layer rides the deploy lane)
    packs/           the pack slot (one packstruct manifest per pack)
    .github/         the test/docs/staging/publish lanes
    .coreforge/      the stamp receipt (`stamp.json`); `updates/` is the conflict drop

## Commands
    npm test             the tool's own battery: tests/*.test.cjs, the pack's armed
                         coverage, and the relation lint
                         tests/tool.test.cjs walks every verb on a tree built to
                         make it refuse; tests/content.test.cjs judges the docs.
                         A verb added without a case there is unwalked.
    npm run check        the registry gate alone (backstruct check)
    npm run gates        the local battery CI runs: coreforge check --all, the
                         derived surfaces, the registry gate, the release receipt
    npm run sync         regenerate the derived surfaces
    npm run sync:check   refuse drift
    npm run page         regenerate back/index.md and docs/back.md
    bash tests/mutation-sweep.sh  silence each gate in a copy and prove a test reds (slow; an audit tool, not a lane)
    npm run build        prerender the landing (web/)
    npm run docs         build the docs
    npm run update       move the shell to the installed coreforge
    npm run update:check report what an update would do (exit 1 when behind)
    npx coreforge doctor the truth battery

## Evidence
`check --evidence <dir>` writes the bundle; `verify <dir>` re-judges it. A digest
check alone is not a verdict: a `report.json` edited to `ok: true` with its
digests recomputed passes `sha256sum -c`, so `verify` re-runs the audit in a
fresh process dated to the bundle's own day and compares finding for finding.
That second run is the only judge that separates a consistent bundle from a true
one; do not describe a bundle as verified on the strength of its hashes.

## Ownership and updates
Shell-owned files (the web components, the docs layout, the workflows, the packs shell files) may be replaced by `coreforge update` only when this site has not modified them. A modified shell file is never clobbered; the new version lands in `.coreforge/updates/` and the report names it. Site-owned files (`site.config.js`, the pages, the docs, the art, the repo docs, `package.json`) are never overwritten; the JSON manifests get a managed-key merge. The receipt `.coreforge/stamp.json` is committed. `coreforge update --check` is the fleet/CI probe; the doctor prints a one-line notice when the installed coreforge is newer than the receipt.

## The log
Every session appends to `labs/TASKS.md`. This repo is a site first: the release surface is `CHANGELOG.md` and the deploy lanes. It also ships a package - `bin/backstruct.mjs`, no dependencies - and `files` in `package.json` is the whole published surface: `bin`, `SPEC.md`, `README.md`, `CHANGELOG.md`, `examples`. `labs/` never ships. A notebook that ships becomes a promise, and the PRD is a living document; link it by absolute URL instead. `examples/demo/` does ship, so it has to pass `check` - `tests/examples.test.cjs` holds that.
