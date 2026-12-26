import { defineConfig } from 'tsdown'

// Two builds, not two entries of one: shared code would move to a chunk, and the command would load
// an extra file on every cold start.
export default defineConfig([
	{ entry: { upx: 'src/cli.ts' }, outDir: 'dist', format: 'esm', platform: 'node', clean: true, dts: false },
	{ entry: { index: 'src/index.ts' }, outDir: 'dist', format: 'esm', platform: 'node', clean: false, dts: true },
])
