import { realRunFs } from './fs.js'
import { resolveSpec, runSpec } from './run.js'

export interface ResolveOptions {
	/** Extra folders to search, in order, after local and global installs. Each is the package's own
	 *  folder, or a folder that holds it as `<root>/<pkg>`. A folder that does not exist is skipped. */
	roots?: string[]
}

export interface RunOptions extends ResolveOptions {
	/** Arguments for the bin, passed on verbatim. */
	args?: string[]
	/** Never fall back to `npx`. With no match the result is exit code 127. */
	localOnly?: boolean
}

/** `notice` holds one line for each copy that was skipped because its bin file is missing. */
export type Resolution =
	/** An installed copy satisfies the range. `dir` is its folder and `bin` its executable file. */
	| { kind: 'installed'; pkg: string; version: string; dir: string; bin: string; notice?: string }
	/** Nothing installed matches. Always the result for a dist-tag, which only a registry can resolve. */
	| { kind: 'missing'; pkg: string; range: string; notice?: string }
	/** The spec is malformed, or the package does not say which bin to run. */
	| { kind: 'error'; message: string; notice?: string }

export type RunResult =
	/** `code` is the child's exit code, or 127 for a `localOnly` miss. `notice` is what the CLI
	 *  prints on stderr: a line for each broken copy skipped, and one when no installed copy matched. */
	| { kind: 'exit'; code: number; notice?: string }
	/** Nothing ran. */
	| { kind: 'error'; code: 1; message: string; notice?: string }

/** Finds the installed copy that `upx <spec>` would run, without running anything. */
export function resolvePackage(spec: string, options: ResolveOptions = {}): Resolution {
	const found = resolveSpec(spec, options.roots ?? [], realRunFs())
	if (found.kind !== 'missing') return found
	return { kind: 'missing', pkg: found.pkg, range: found.range, notice: found.notice }
}

/** Runs `spec` as the `upx` command would, and returns when the child exits. The child inherits
 *  this process's stdio, working folder, and environment. Prints nothing itself. Throws when the
 *  operating system cannot start the child. */
export function runPackage(spec: string, options: RunOptions = {}): RunResult {
	const { args = [], roots = [], localOnly = false } = options
	const outcome = runSpec(spec, { args, roots, localOnly }, realRunFs())
	return outcome.kind === 'error' ? { ...outcome, code: 1 } : outcome
}
