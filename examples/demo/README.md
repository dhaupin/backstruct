# demo - the smallest tree that passes

A package with a version, a registry, an entry that carries `--old` until 2.0.0, the code that implements it, and a proof that runs. The version matters: `until` is compared with it, so a tree that names none is refused rather than read as 0.0.0.

```bash
backstruct check --root examples/demo
backstruct plan  --root examples/demo
backstruct trace old-flag --root examples/demo
```

`check` prints one line. To see the loop close, retire the entry:

```bash
backstruct retire old-flag --root examples/demo --version 2.0.0 --force --approver "someone else"
backstruct check --root examples/demo
```

The second `check` fails by design: the annotation in `src/old-flag.mjs` still says `BACKSTRUCT:`, and a retired entry's annotation must say `BACKSTRUCT-TOMBSTONE:`. That refusal is the whole idea - the code cannot quietly outlive the date.
