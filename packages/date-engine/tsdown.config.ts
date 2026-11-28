import { libraryConfig } from '../../tsdown-config.ts'

export default libraryConfig({
  index: 'src/index.ts',
  temporal: 'src/temporal/full-engine.ts',
  'temporal-gregorian': 'src/temporal/gregorian-engine.ts',
})
