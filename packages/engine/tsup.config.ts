import { defineConfig } from 'tsup'
import { version } from './package.json'

export default defineConfig({
  define: { __NOMARK_ENGINE_VERSION__: JSON.stringify(version) },
  entry: {
    index: 'src/index.ts',
    cli: 'src/cli/index.ts',
  },
  format: ['esm', 'cjs'],
  dts: { entry: { index: 'src/index.ts' } },
  clean: true,
  sourcemap: true,
  target: 'es2022',
  outDir: 'dist',
  banner: ({ format }) => format === 'esm' ? {} : {},
})
