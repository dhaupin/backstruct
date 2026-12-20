# Tasks

The rolling work log for backstruct. Every session appends a dated entry; the log is the memory.

## Initial stamp

- Stamped from the coreforge shell. Replace the landing (`web/src/pages/Home.jsx`), the docs home (`docs/index.md`), and the tagline/description in `site.config.js`.

## 2026-12-20 - the site says what the tool does

- Identity: tagline, description (inside the 165-char meta window), and the wordmark accent; nav relabelled `Kit` to `Style guide`.
- Landing rewritten: hero, the registry/annotation code sample, three claims, the seven gates, the tombstone, the verbs, and the closing CTA.
- Shared why/what/how pages rewritten for backstruct; the landing links to docs-only pages by absolute URL, because a `/registry/` link is a dead route on the landing.
- Docs: new `registry.md`, `gates.md`, `evidence.md`, `cli.md`; overview rewritten; nav grouped; `shell-cli.md` became `cli.md` with `redirect_from: shell-cli/`.
- CLI: `check --evidence <dir>` writes the audit bundle (`manifest.json` + `SHA256SUMS`); `retire --approver` refuses when the approver is the owner; findings sorted by place; the annotation scan ignores markdown fences and inline code spans.
- Registry: the first real entry, `cli-page-rename`, proven by `tests/docs.test.cjs`; `page` regenerated `back/index.md` and `docs/back.md`.
- Release: 0.2.0, dated changelog, `docs/discussions/2026-12-20-v0.2.0.md`.
- Fixed the CI hole: `poststruct` is pinned in devDependencies, so the shipped-tree audit step can install it. The audit is clean at `--max-warnings 0`.
- SPEC: gate count and conformance path corrected; `page`, `drift`, `release` named as additive surface verbs.
