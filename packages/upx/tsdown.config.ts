import { defineConfig } from 'tsdown'

// Two builds, not two entries of one: shared code would move to a chunk, and the command would load
// an extra file on every cold start.
// `semver` is a devDependency, so tsdown bundles it. Loading its many files added
// about 13ms to each call. Bundling anything else fails the build.
const deps = { onlyBundle: ['semver'] }

export default defineConfig([
	{ entry: { upx: 'src/cli.ts' }, outDir: 'dist', format: 'esm', platform: 'node', clean: true, dts: false, deps },
	{ entry: { index: 'src/index.ts' }, outDir: 'dist', format: 'esm', platform: 'node', clean: false, dts: true, deps },
])
