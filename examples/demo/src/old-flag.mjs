// BACKSTRUCT: old-flag - reads --old as --new until 2.0.0

export function readFlag(argv) {
  const i = argv.indexOf('--old')
  if (i >= 0) return { name: argv[i + 1], via: '--old' }
  const j = argv.indexOf('--new')
  return j >= 0 ? { name: argv[j + 1], via: '--new' } : null
}
