# Changelog

All notable changes to backstruct.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), [SemVer](https://semver.org/).

## [0.2.1] - 2026-12-20

### Added

- `examples/demo/` is a tree that passes: one entry, the code that carries it, and a proof that runs, small enough to read in a minute. `npx backstruct check --root node_modules/backstruct/examples/demo` works on a fresh install, and its README shows the retire loop closing - the second `check` fails because the annotation still says `BACKSTRUCT:`.
- `package.json` says where the package lives: `repository`, `homepage`, `bugs`, `keywords`, and `author`, so the npm page links back to the site and the issues instead of rendering blank.

### Fixed

- The tarball shipped `labs/TASKS.md` - this repo's session log - and shipped no `CHANGELOG.md`. `labs/` is not a published surface at all now: it is a working notebook, and a notebook that ships becomes a promise. `npm pack` is eleven files: the CLI, the spec, the readme, the notes, and the two examples.
- The README's relative links (`./SPEC.md`, `./examples/demo/`) resolved on GitHub and 404'd on the npm page. They are absolute now.
- The landing moved to its own host. `site.config.js` carried `https://backstruct.pages.dev` as `url`, so the baked canonical, the sitemap, `robots.txt`, the Open Graph URLs, and the docs footer's Terms/Privacy/Web links all named the Pages subdomain. They name `https://backstruct.creadev.org` now.

## [0.2.0] - 2026-12-20

### Added

- `check --evidence <dir>` writes the audit bundle: the registry, the fixture receipts, the run report, a `manifest.json` with a sha256 per file, and a `SHA256SUMS` file that `sha256sum -c` reads.
- `retire --approver <who>` records who signed a retirement, and refuses when the approver is also the owner (SPEC 1 section 7.5).
- The findings are sorted by place, so two runs over the same tree print the same bytes.
- `backstruct --help` prints the verbs and flags without reading anything, and now names all of them.
- `page` and `retire` answer `--json` like the other verbs, so the whole contract holds.
- Docs: the registry, gates, evidence, and adoption pages; the landing, the shared why/what/how pages, and the legal pages now describe backstruct rather than the shell it was stamped from.
- A real registry entry: `cli-page-rename`, with a proof in `tests/docs.test.cjs`.

### Changed

- `retire` exits 1, not 2, when the tree refuses it: a proof that still runs, an approver who is also the owner, an entry with no `replace`. Exit 2 is now only for a wrong call - no `--version`, an id the registry does not have.
- `docs/shell-cli.md` is now `docs/cli.md`. The old `/shell-cli/` permalink redirects to the new page, so inbound links keep working.
- `npm run build` prerenders the landing (`web/`), which is what the deploy lane expects; `npm run page` regenerates `back/index.md` and `docs/back.md`.
- The annotation scan ignores markdown fences and inline code spans, so a page that teaches the annotation form does not have to declare its examples.

### Fixed

- `back-code` tells the two annotation forms apart: a live `BACKSTRUCT:` on a retired id fails, a `BACKSTRUCT-TOMBSTONE:` on a live id fails, and a tombstone annotation no longer satisfies an entry's `code` claim. Before this, a shim could keep answering after the registry said its entry had died.
- The release gate passes again: the changelog carries a dated version heading and the announcement post exists.
- The landing's code samples pointed at `bin/coreforge.mjs`; they now describe a project's own `src/args.mjs`.
- The footer's maker link pointed at the GitHub profile while the label said `backstruct`; both now point at the repository.
- The content security policy allows only same-origin script, style, font, image, and connect sources, which is what the privacy page claims.
- `check --evidence` prints the `cd <dir>` that makes its own `sha256sum -c` instruction true.
- `page` writes a `/back` page that renders: an empty table now carries a placeholder row kramdown parses (a row of hyphens is prose to it), and the docs copy keeps its heading instead of starting mid-sentence.
- Every docs page opens with one `h1`; the five pages that began with prose now begin with their title.
- The landing's shared-content renderer draws tables (`web/src/components/markdown.js`), so the field and gate lists on `/what` are tables on both halves instead of a line of pipes on the landing.
- `docs/cli.md` documented the verbs but six of the flags `--help` prints - `--registry`, `--dir`, `--changelog`, `--pkg`, `--discussions`, `--today` - appeared nowhere on the page. It has a flags table now, one row per switch, with the verb that reads it and its default.
- The docs URL was a dead link: `site.config.js` declared `https://docs.backstruct.pages.dev`, which answers 404 for every path, while the lane publishes this repo's docs to the family's Pages site at `https://docs.creadev.org/backstruct/`. `docs.host`, `docs.baseurl`, and `docs.url` now name that host and path, `npm run sync` writes the baseurl into `docs/_config.yml`, and every internal docs link carries it - the built docs and the landing's docs links were both 404ing before this.
- CI: the battery ran poststruct twice. The explicit step wrote a `poststruct.config.json` at the root to arm the prose pack, and the `SHIPPED` gate read that same file and armed the same pack again - which poststruct refuses as a name collision, so every push failed in CI while the gates passed locally. The gate owns that audit; the duplicate step is gone.
- The docs lane gets its paragraph rhythm back (`docs/assets/site.css`): the layout's reset zeroes every margin and nothing restored one, so two paragraphs read as a single block. Docs tables also fit a phone now - unbreakable code tokens wrap.
- The legal page titles follow the site's `Page - what it is` form instead of `Page | site`.

## [0.1.0] - 2026-12-19

- Initial site, stamped from the coreforge shell.
