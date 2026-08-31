import { scriptDb } from '../../scripts/db'
import { runSeed } from './run'

runSeed()
  .catch((error: unknown) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => scriptDb.$disconnect())
