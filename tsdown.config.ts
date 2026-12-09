import { defineConfig } from 'tsdown'

/**
 * Client bundle: CJS for the browser, so every runtime import stays a
 * `require()` the __ModuleLoader__ factory resolves from DSH's module table.
 * scripts/wrap-client.mjs then wraps the output in the loader factory.
 */
export default defineConfig({
  entry: ['src/client/index.ts'],
  format: ['cjs'],
  platform: 'browser',
  outDir: 'client',
  tsconfig: 'tsconfig.client.json',
  deps: {
    neverBundle: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', '@deepseek-ai/dsh-client-ui-primitives'],
  },
  sourcemap: false,
  dts: false,
  clean: true,
  outputOptions: {
    entryFileNames: 'client.js',
  },
})
