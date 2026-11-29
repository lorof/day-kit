// Packs the published packages, installs the tarballs into a fresh consumer project (npm, not
// workspace links) and verifies Node SSR, React SSR, TypeScript declarations and bundle contents.
// Usage: pnpm build && pnpm verify:packages
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../..')
const work = join(root, '.tmp/package-consumer')
const tarballs = join(work, 'tarballs')

function run(command, args, cwd = work) {
  execFileSync(command, args, { cwd, stdio: 'inherit' })
}

function step(title) {
  console.log(`\n=== ${title}`)
}

rmSync(work, { recursive: true, force: true })
mkdirSync(tarballs, { recursive: true })

step('pack')
for (const name of ['date-engine', 'core', 'react', 'vue', 'svelte', 'gantt']) {
  run('pnpm', ['pack', '--pack-destination', tarballs], join(root, 'packages', name))
}
const tarball = (name) => {
  const file = readdirSync(tarballs).find((entry) => entry.startsWith(`day-kit-${name}-`))
  if (file === undefined) throw new Error(`missing tarball for ${name}`)
  return `file:./tarballs/${file}`
}

step('install (npm, from tarballs)')
writeFileSync(
  join(work, 'package.json'),
  JSON.stringify(
    {
      name: 'day-kit-package-consumer',
      private: true,
      type: 'module',
      dependencies: {
        '@day-kit/date-engine': tarball('date-engine'),
        '@day-kit/core': tarball('core'),
        '@day-kit/react': tarball('react'),
        '@day-kit/vue': tarball('vue'),
        '@day-kit/svelte': tarball('svelte'),
        '@day-kit/gantt': tarball('gantt'),
        react: '19.3.1',
        'react-dom': '19.3.1',
        vue: '3.5.46',
        svelte: '5.59.2',
      },
      devDependencies: {
        '@types/react': '19.3.3',
        '@types/react-dom': '19.3.0',
        rolldown: '1.3.4',
        typescript: '6.0.3',
      },
    },
    null,
    2,
  ),
)
run('npm', ['install', '--no-audit', '--no-fund', '--loglevel=error'])
cpSync(join(here, 'fixtures'), join(work, 'src'), { recursive: true })

step('node SSR (core)')
run('node', ['src/ssr-core.mjs'])

step('react SSR (adapter)')
run('node', ['src/ssr-react.mjs'])

step('vue SSR (adapter)')
run('node', ['src/ssr-vue.mjs'])

step('svelte SSR (adapter)')
run('node', ['src/ssr-svelte.mjs'])

step('typescript consumers')
for (const [moduleResolution, module] of [
  ['bundler', 'esnext'],
  ['node16', 'node16'],
]) {
  const config = {
    compilerOptions: {
      strict: true,
      noEmit: true,
      skipLibCheck: false,
      target: 'es2022',
      lib: ['es2023', 'dom'],
      module,
      moduleResolution,
      types: [],
    },
    files: ['src/types-consumer.ts'],
  }
  writeFileSync(join(work, `tsconfig.${moduleResolution}.json`), JSON.stringify(config, null, 2))
  run('npx', ['tsc', '-p', `tsconfig.${moduleResolution}.json`])
  console.log(`types (${moduleResolution}): ok`)
}

step('bundles')
const { build } = await import(join(work, 'node_modules/rolldown/dist/index.mjs'))
const polyfillMarkers = ['Invalid Calendar', 'Out-of-bounds date']
const exoticCalendarMarker = 'meiji'
const schedulerMarkers = [
  'time-grid',
  'event-layout',
  'event-interactions',
  'unknown-event',
  'duplicate-id',
]
const otherViewMarkers = [
  'day-view',
  'week-view',
  'month-picker-view',
  'year-view',
  'years-view',
  'timeline',
]

const results = []
for (const name of ['picker', 'scheduler', 'international', 'stub-engine', 'gantt']) {
  const file = join(work, 'dist', `${name}.js`)
  await build({
    input: join(work, 'src', `${name}.ts`),
    cwd: work,
    output: { file, format: 'esm', minify: true },
    logLevel: 'silent',
  })
  // The same bundle with temporal-polyfill external: the library's own code (core + engine adapter).
  const libraryFile = join(work, 'dist', `${name}.library.js`)
  await build({
    input: join(work, 'src', `${name}.ts`),
    cwd: work,
    external: [/^temporal-polyfill/],
    output: { file: libraryFile, format: 'esm', minify: true },
    logLevel: 'silent',
  })
  const code = readFileSync(file)
  const library = readFileSync(libraryFile)
  const text = code.toString('utf8')
  const has = (marker) => text.includes(marker)
  const kb = (bytes) => Number((bytes / 1024).toFixed(1))
  results.push({
    name,
    minKb: kb(code.length),
    gzipKb: kb(gzipSync(code).length),
    libraryMinKb: kb(library.length),
    libraryGzipKb: kb(gzipSync(library).length),
    polyfill: polyfillMarkers.some(has),
    exoticCalendars: has(exoticCalendarMarker),
    schedulerCode: schedulerMarkers.filter(has),
    otherViews: otherViewMarkers.filter(has),
  })
}
console.table(results)

const byName = Object.fromEntries(results.map((result) => [result.name, result]))
const failures = []
const expect = (condition, message) => {
  if (!condition) failures.push(message)
}
expect(byName.picker.schedulerCode.length === 0, 'picker must not contain scheduler code')
expect(byName.picker.otherViews.length === 0, 'picker must not contain other views')
expect(
  !byName.picker.exoticCalendars,
  'picker (Gregorian engine) must not contain non-Gregorian calendar data',
)
expect(byName.picker.polyfill, 'picker must contain the polyfill (positive control)')
expect(
  byName.scheduler.schedulerCode.length > 0,
  'scheduler must contain scheduler code (positive control)',
)
expect(byName.international.exoticCalendars, 'international must contain every calendar system')
expect(!byName['stub-engine'].polyfill, 'stub-engine bundle must not contain temporal-polyfill')

// Adapters: the lane limit (DOM measuring) only ships when it is imported.
const laneMarkers = ['data-lane-more', 'ResizeObserver']
const adapterBundles = {}
for (const name of ['adapters', 'adapters-lanes']) {
  const file = join(work, 'dist', `${name}.js`)
  await build({
    input: join(work, 'src', `${name}.ts`),
    cwd: work,
    external: [/^react/, /^vue/, /^svelte/, /^@day-kit\/core/],
    output: { file, format: 'esm', minify: true },
    logLevel: 'silent',
  })
  const text = readFileSync(file, 'utf8')
  adapterBundles[name] = laneMarkers.filter((marker) => text.includes(marker))
}
console.log('lane-limit code in adapter bundles:', adapterBundles)
expect(adapterBundles.adapters.length === 0, 'adapters without useRowLaneLimit must not contain it')
expect(
  adapterBundles['adapters-lanes'].length === laneMarkers.length,
  'adapters with useRowLaneLimit must contain it (positive control)',
)

const reactDist = readFileSync(join(work, 'node_modules/@day-kit/react/dist/index.js'), 'utf8')
expect(/from ["']react["']/.test(reactDist), '@day-kit/react must import react as an external')
expect(
  !reactDist.includes('__SECRET_INTERNALS') && reactDist.length < 8_000,
  '@day-kit/react must not bundle react',
)

const vueDist = readFileSync(join(work, 'node_modules/@day-kit/vue/dist/index.js'), 'utf8')
expect(/from ["']vue["']/.test(vueDist), '@day-kit/vue must import vue as an external')
expect(vueDist.length < 8_000, '@day-kit/vue must not bundle vue')

const svelteDist = readFileSync(join(work, 'node_modules/@day-kit/svelte/dist/index.js'), 'utf8')
expect(
  /from ["']svelte\/reactivity["']/.test(svelteDist),
  '@day-kit/svelte must import svelte as an external',
)
expect(svelteDist.length < 8_000, '@day-kit/svelte must not bundle svelte')

const ganttDist = readFileSync(join(work, 'node_modules/@day-kit/gantt/dist/index.js'), 'utf8')
expect(
  /from ["']@day-kit\/core["']/.test(ganttDist),
  '@day-kit/gantt must import core as an external',
)
expect(
  ganttDist.length < 40_000 && !ganttDist.includes('function createCalendar'),
  '@day-kit/gantt must not bundle core',
)

writeFileSync(join(work, 'results.json'), JSON.stringify(results, null, 2))
if (failures.length > 0) {
  console.error('\nFAILED:\n- ' + failures.join('\n- '))
  process.exit(1)
}
console.log('\nAll package checks passed.')
