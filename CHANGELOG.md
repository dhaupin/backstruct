# Changelog

All notable changes to backstruct.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), [SemVer](https://semver.org/).

## [Unreleased]

## [0.2.0] - 2026-12-20

### Added

- `check --evidence <dir>` writes the audit bundle: the registry, the fixture receipts, the run report, a `manifest.json` with a sha256 per file, and a `SHA256SUMS` file that `sha256sum -c` reads.
- `retire --approver <who>` records who signed a retirement, and refuses when the approver is also the owner (SPEC 1 section 7.5).
- The findings are sorted by place, so two runs over the same tree print the same bytes.
- `backstruct --help` prints the verbs and flags without reading anything.
- Docs: the registry, gates, evidence, and adoption pages; the landing, the shared why/what/how pages, and the legal pages now describe backstruct rather than the shell it was stamped from.
- A real registry entry: `cli-page-rename`, with a proof in `tests/docs.test.cjs`.

### Changed

- `docs/shell-cli.md` is now `docs/cli.md`. The old `/shell-cli/` permalink redirects to the new page, so inbound links keep working.
- `npm run build` prerenders the landing (`web/`), which is what the deploy lane expects; `npm run page` regenerates `back/index.md` and `docs/back.md`.
- The annotation scan ignores markdown fences and inline code spans, so a page that teaches the annotation form does not have to declare its examples.

### Fixed

- The release gate passes again: the changelog carries a dated version heading and the announcement post exists.

## [0.1.0] - 2026-12-19

- Initial site, stamped from the coreforge shell.
