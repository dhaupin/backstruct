// The proof a registry entry names: it runs, and it fails when the old spelling stops working.
import { readFlag } from './src/old-flag.mjs'

const got = readFlag(['--old', 'alpha'])
if (got?.name !== 'alpha' || got.via !== '--old') {
  console.error('proof failed: --old no longer reads a name')
  process.exit(1)
}
console.log('proof: --old alpha -> alpha')
