---
permalink: discussions/announcing-v0.2.1/
layout: default
title: "v0.2.1: the site has its own address"
description: The landing moved to backstruct.creadev.org, and every surface that named the Pages subdomain moved with it.
version: 0.2.1
---

# v0.2.1: the site has its own address

The landing serves at [backstruct.creadev.org](https://backstruct.creadev.org). The docs already lived at [docs.creadev.org/backstruct](https://docs.creadev.org/backstruct); the site now matches, and one hostname is no longer an accident of where it was first deployed.

## What moved

`site.config.js` carries `url`, and everything else derives from it: the canonical tag on every baked page, `sitemap.xml`, `robots.txt`'s `Sitemap:` line, the Open Graph URLs, and the docs footer's Terms, Privacy, and Web links. The old value was `https://backstruct.pages.dev`, the Pages subdomain the project was stamped with. Changing one field moved all of them.

The Pages subdomain still answers, so nothing that linked to it broke. It is a second door, not the address.

## The package changed too

The tarball was shipping `labs/TASKS.md`, this repo's session log, and no changelog. `npm pack` is eleven files now: the CLI, `SPEC.md`, `README.md`, `CHANGELOG.md`, and the two examples. `labs/` ships nothing at all - it is a working notebook, and a notebook that ships becomes a promise. `package.json` also says where the package lives - `repository`, `homepage`, `bugs` - because an npm page with no links back is a dead end.

There is a runnable example now, `examples/demo/`: one entry, the code that carries it, and a proof that runs. On a fresh install:

```bash
npx backstruct check --root node_modules/backstruct/examples/demo
```

That prints the same one line this repo prints, which is the point - the smallest possible tree passes the same seven gates.

## How to check it

```bash
curl -s https://backstruct.creadev.org/ | grep -o 'canonical" href="[^"]*"'
curl -s https://backstruct.creadev.org/robots.txt | tail -1
curl -s https://backstruct.creadev.org/sitemap.xml | head -3
```

Each line names `backstruct.creadev.org`, and the docs pages name `docs.creadev.org/backstruct`. Two hosts, one project, and every page says which one it belongs to.
