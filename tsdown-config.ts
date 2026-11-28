import { defineConfig, type UserConfigFn } from 'tsdown'

/**
 * Shared library build. `pnpm build` runs the full pipeline with publint and attw;
 * watch mode (`pnpm dev`) skips cleaning and package validation for fast rebuilds.
 */
export function libraryConfig(entry: Readonly<Record<string, string>>): UserConfigFn {
  return defineConfig((inlineConfig) => {
    const watching = inlineConfig.watch !== undefined && inlineConfig.watch !== false
    return {
      entry: { ...entry },
      format: 'esm',
      platform: 'neutral',
      target: 'es2022',
      dts: true,
      sourcemap: true,
      clean: !watching,
      publint: !watching,
      attw: watching ? false : { profile: 'esm-only', level: 'error' },
      logLevel: watching ? 'warn' : 'info',
    }
  })
}
