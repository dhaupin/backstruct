# Deploy backstruct

Two hosts, two owners, no third.

## The landing (Cloudflare Pages)

Create a Pages project connected to https://github.com/dhaupin/backstruct. Use:

- Framework preset: None (or Vite)
- Root directory: `web` (lowercase; `Web` is a different directory)
- Build command: `npm run build`
- Build output directory: `dist`
- Node version: 20.19 or newer

The build runs `prestruct build`: it prerenders every route into `dist/`, writes `dist/robots.txt` from the `robots` block in `site.config.js`, and repairs the 404. `web/public/_headers` and `web/public/_redirects` are Cloudflare's own files and ship with the build. Set the custom domain in the Pages project (the canonical URL is https://backstruct.creadev.org, and `site.config.js` carries it as `url`).

## The docs (GitHub Pages, the shared freestruct lane)

`.github/workflows/docs-deploy.yml` is a thin caller of the family's one docs lane (`dhaupin/freestruct`, pinned to a tag's SHA). Set the Pages source to GitHub Actions once. The lane builds on `main`, `staging`, and pull requests, and only the run on `main` deploys.

The docs publish to the family's Pages site at https://docs.creadev.org/backstruct/ - a project site, so the repo name is the path. That makes `docs.host`, `docs.baseurl`, and `docs.url` three separate fields in `site.config.js` (`https://docs.creadev.org` + `/backstruct` + the two joined), and `npm run sync` writes them into `docs/_config.yml`. A `docs.url` that is not host plus baseurl ships a link nobody checked; the DOCS URL gate refuses it.

The docs baseurl is generated from `site.config.js` into `docs/_config.yml`; run `npm run sync` before committing an identity change.

That Pages site has one owner. A second workflow deploying an artifact to the same Pages site would overwrite the docs on every push, which is why there is no second one: the registry page (`/back/`) is part of the docs build, not a separate deploy.

## What runs where

| lane | trigger | does |
| --- | --- | --- |
| `test.yml` | push to `main`/`staging`, every pull request | the battery: `npm test`, `backstruct check`, `backstruct release`, the derived-surface check, the shell's gates, the prerender audit |
| `docs-deploy.yml` | `docs/**` or `site.config.js` change on `main`/`staging`, pull requests | builds the docs; deploys only from `main` |
| `staging-ff-sync.yml` | push to `main` | fast-forwards `staging` to `main` |
| Cloudflare Pages | git integration, `main` | builds `web/` and publishes the landing |

`staging` is an integration branch: it builds and audits everything and publishes nothing.

## The first release

1. `npm install` and `npm install --prefix web`; commit both lockfiles.
2. `npm test` and `npx coreforge doctor`.
3. Push to `main`: the landing and the docs deploy from it.
