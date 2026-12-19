# backstruct

**The rewind schema.** A registry, a gate and a verb set for everything a project carries for compatibility's sake - aliases, renames, config keys that moved, shims, data migrations, and the frozen fixtures that keep the old shapes runnable.

The point is not to keep legacy alive. It is to make legacy **findable, provable and finite**: every entry has a replacement, a proof that still runs, and a date it dies. A passed date fails the build.

- **[labs/prd-backstruct.md](./labs/prd-backstruct.md)** - the PRD: the problem (with receipts from coreforge#298), the `back.json` shape, the seven kinds, the six gates, the verbs, and coreforge's eight-entry first cut.

Status: **PRD stage.** Nothing is built. The spec is written so it can be argued with before it is written in code.
