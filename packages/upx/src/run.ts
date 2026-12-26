import * as path from 'node:path'
// Each function by its own path, so the bundle carries only the part of semver `upx` uses.
import satisfies from 'semver/functions/satisfies.js'
import validRange from 'semver/ranges/valid.js'

/** One candidate install of a package — local (an ancestor `node_modules`) or global (`npm root
 *  -g`). `bin` is `package.json`'s raw `bin` field, unresolved. */
export interface Install {
	/** Absolute path to the install's package directory (where its `package.json` lives). */
	dir: string
	version: string
	bin: string | Record<string, string> | undefined
}

/** The filesystem/process boundary `upx`'s resolution needs — implemented by `run/fs.ts` for real
 *  use, faked in tests. Local installs are returned nearest-first (Background's cwd `node_modules`
 *  before any ancestor's). */
export interface RunFs {
	findLocalInstalls(pkg: string): Install[]
	findGlobalInstall(pkg: string): Install | undefined
	/** Installs of `pkg` in the caller's extra roots, in the order the roots were given. */
	findRootInstalls(pkg: string, roots: string[]): Install[]
	/** Whether `binPath` is a file. A copy that was never built declares a bin it does not hold. */
	hasBin(binPath: string): boolean
	/** Spawns `binPath` with `args`, inheriting stdio; returns the child's exit code. */
	spawnBin(binPath: string, args: string[]): number
	/** Spawns `npx` with `args` (the package spec first, then the child args), inheriting stdio;
	 *  returns the child's exit code. */
	spawnNpx(args: string[]): number
}

export interface ParsedSpec {
	pkg: string
	range: string
	/** True for a bare package (no `@range`, or a trailing `@` with an empty range) — the npx
	 *  fallback then omits the `@range` suffix entirely. */
	bare: boolean
}

export type ParseSpecResult = { ok: true; spec: ParsedSpec } | { ok: false; error: string }

const NPM_NAME_PATTERN = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/

/** A loose approximation of npm's package-name rules: lowercase, alphanumeric/`.`/`_`/`-`, an
 *  optional `@scope/` prefix, non-empty. Good enough to reject the obviously malformed without
 *  chasing every edge npm itself enforces. */
export function isValidPackageName(name: string): boolean {
	if (!name || name.length > 214) return false
	return NPM_NAME_PATTERN.test(name)
}

/** Splits `<pkg>@<range>` on the **last** `@` at index > 0, so a scoped name's leading `@` survives.
 *  No `@` after index 0 — or a trailing `@` with an empty range — is a bare package (range `*`). A
 *  package name that is empty or violates npm's naming rules is a fail-loud error. */
export function parseSpec(spec: string): ParseSpecResult {
	if (!spec) return { ok: false, error: 'error: no package spec given' }

	const lastAt = spec.lastIndexOf('@')
	let pkg: string
	let rangeRaw: string
	if (lastAt <= 0) {
		pkg = spec
		rangeRaw = ''
	} else {
		pkg = spec.slice(0, lastAt)
		rangeRaw = spec.slice(lastAt + 1)
	}

	if (!isValidPackageName(pkg)) {
		return { ok: false, error: `error: unparseable package spec "${spec}"` }
	}

	const bare = rangeRaw === ''
	return { ok: true, spec: { pkg, range: bare ? '*' : rangeRaw, bare } }
}

/** A valid semver range drives local-first matching; a non-empty non-semver spec (`next`,
 *  `latest`) is a dist-tag that can't be matched against an installed `package.json` version. */
export function isSemverRange(range: string): boolean {
	return validRange(range) !== null
}

/** Nearest-local → global → extra roots, first install whose version satisfies `range`. `locals` must already be
 *  nearest-first.
 *
 *  `getGlobalInstall` is a **thunk, called at most once and only after every local install has been
 *  ruled out**. Locating the global root shells out to `npm root -g`, which costs a full npm
 *  start-up (~75ms — comparable to everything else `upx` does put together), so a local hit must
 *  never pay for it. `getRootInstalls` is lazy too, and called only after the global miss.
 *
 *  `isUsable` is asked only about an install that satisfies; the search passes over one it rejects. */
export function selectInstall(
	range: string,
	locals: Install[],
	getGlobalInstall: () => Install | undefined,
	getRootInstalls: () => Install[] = () => [],
	isUsable: (install: Install) => boolean = () => true,
): Install | undefined {
	const matches = (install: Install) => satisfies(install.version, range) && isUsable(install)
	const local = locals.find(matches)
	if (local) return local
	const globalInstall = getGlobalInstall()
	if (globalInstall && matches(globalInstall)) return globalInstall
	return getRootInstalls().find(matches)
}

export type ResolveBinResult = { ok: true; bin: string } | { ok: false; error: string }

/** Resolves the executable from a `package.json` `bin` field: a string bin, an object entry keyed
 *  by the package's unscoped name (even among several bins), or a single-entry object. A
 *  multi-entry object with no name match, or a missing `bin` field entirely, fails loud — `upx`
 *  never guesses which bin to run. */
export function resolveBinPath(pkgName: string, bin: string | Record<string, string> | undefined): ResolveBinResult {
	if (bin === undefined) {
		return { ok: false, error: `error: package "${pkgName}" declares no bin field` }
	}
	if (typeof bin === 'string') return { ok: true, bin }

	const entries = Object.entries(bin)
	if (entries.length === 0) {
		return { ok: false, error: `error: package "${pkgName}" declares no bin field` }
	}
	if (entries.length === 1) return { ok: true, bin: entries[0]![1]! }

	const unscoped = pkgName.includes('/') ? pkgName.slice(pkgName.lastIndexOf('/') + 1) : pkgName
	const match = bin[unscoped] ?? bin[pkgName]
	if (match) return { ok: true, bin: match }

	return {
		ok: false,
		error: `error: package "${pkgName}" declares multiple bins and none matches its name — upx never guesses which to run`,
	}
}

export interface ParsedArgv {
	help: boolean
	/** `--local-only` seen before the spec — resolve as usual, but never fall back to `npx` on a
	 *  miss (exit 127 with a notice instead). */
	localOnly: boolean
	/** Every `--root` seen before the spec, in order; absent when there is none. */
	roots?: string[]
	spec: string | undefined
	childArgs: string[]
}

export type ParseArgvResult = { ok: true; args: ParsedArgv } | { ok: false; error: string }

/** A flag is a token starting with `-`; `upx`'s own flags are recognized only before the first
 *  non-flag token (the package spec) — everything from the spec onward belongs to the child,
 *  including a `--local-only` that appears after it. An unknown flag before the spec fails loud. */
export function parseArgv(argv: string[]): ParseArgvResult {
	if (argv.length === 0) {
		return { ok: false, error: 'error: no package spec given' }
	}

	let localOnly = false
	const roots: string[] = []
	let i = 0
	while (i < argv.length) {
		const token = argv[i]!
		if (!token.startsWith('-')) break

		if (token === '--help' || token === '-h') {
			return { ok: true, args: { help: true, localOnly, spec: undefined, childArgs: [] } }
		}
		if (token === '--local-only') {
			localOnly = true
		} else if (token === '--root' || token.startsWith('--root=')) {
			const root = token === '--root' ? argv[++i] : token.slice('--root='.length)
			// `--root --local-only` is a forgotten folder, not a folder named `--local-only`.
			if (!root || (token === '--root' && root.startsWith('-'))) {
				return { ok: false, error: 'error: --root needs a folder' }
			}
			roots.push(root)
		} else {
			return { ok: false, error: `error: unknown flag "${token}"` }
		}
		i++
	}

	if (i >= argv.length) {
		return { ok: false, error: 'error: no package spec given' }
	}

	const args: ParsedArgv = { help: false, localOnly, spec: argv[i]!, childArgs: argv.slice(i + 1) }
	if (roots.length > 0) args.roots = roots
	return { ok: true, args }
}

export function fallbackNotice(pkg: string, range: string): string {
	return `upx: no installed ${pkg} satisfies "${range}", using npx`
}

/** A dist-tag (`next`, `latest`) is not a version range, so the miss notice must not claim the
 *  installed versions failed to "satisfy" it — it never could. Keeps the fixed
 *  `upx: no installed <pkg>` prefix shared with {@link fallbackNotice}. */
export function distTagNotice(pkg: string, tag: string): string {
	return `upx: no installed ${pkg}; "${tag}" is a dist-tag, using npx`
}

/** The `--local-only` miss notice for a semver range (including the bare-package range `*`) —
 *  same wording as {@link fallbackNotice}, naming why npx was skipped rather than used. */
export function localOnlyMissNotice(pkg: string, range: string): string {
	return `upx: no installed ${pkg} satisfies "${range}", skipped npx (--local-only)`
}

/** The `--local-only` miss notice for a dist-tag spec — same wording as {@link distTagNotice},
 *  naming why npx was skipped rather than used. A dist-tag can never be matched against an
 *  installed version, so it is always a miss under `--local-only`. */
export function localOnlyDistTagNotice(pkg: string, tag: string): string {
	return `upx: no installed ${pkg}; "${tag}" is a dist-tag, skipped npx (--local-only)`
}

/** The line for a copy that satisfies the range but cannot run. Names its folder, since that is what
 *  a user has to repair or remove. */
export function brokenCopyNotice(pkg: string, install: Install): string {
	return `upx: skipped ${pkg}@${install.version} in ${install.dir}, its bin file is missing`
}

export const HELP_TEXT = `Usage: upx [--local-only] [--root <dir>]… <pkg>@<range> [args…]

Runs a package's CLI from a local or global install matching <range>, falling
back to npx when nothing installed satisfies it.

Options:
  --local-only  Never fall back to npx. Exit 127 when no installed copy
                satisfies <range>.
  --root <dir>  Also search <dir>, after local and global installs. <dir> is
                the package's own folder, or a folder that holds it as
                <dir>/<pkg>. Repeat it to search more folders, in order.

Example:
  $ upx semver@^7 --coerce v1.2
`

export type RunOutcome =
	| { kind: 'help'; text: string }
	| { kind: 'error'; message: string; notice?: string }
	| { kind: 'exit'; code: number; notice?: string }

/** `notice` holds one line for each broken copy the search skipped. */
export type SpecResolution =
	| { kind: 'installed'; pkg: string; version: string; dir: string; bin: string; notice?: string }
	| { kind: 'missing'; pkg: string; range: string; bare: boolean; distTag: boolean; notice?: string }
	| { kind: 'error'; message: string; notice?: string }

/** Finds the installed copy a spec names, per the Resolution algorithm in the spec: parse →
 *  classify the range → search local, global, then the extra roots → resolve the bin. */
export function resolveSpec(spec: string, roots: string[], fs: RunFs): SpecResolution {
	if (roots.includes('')) return { kind: 'error', message: 'error: an extra root is empty' }

	const specResult = parseSpec(spec)
	if (!specResult.ok) return { kind: 'error', message: specResult.error }

	const { pkg, range, bare } = specResult.spec
	if (!isSemverRange(range)) return { kind: 'missing', pkg, range, bare, distTag: true }

	// A set, because an extra root may name a folder already searched.
	const skipped = new Set<string>()
	const isUsable = (install: Install): boolean => {
		const binResult = resolveBinPath(pkg, install.bin)
		// An ambiguous or undeclared bin is not a broken copy: it is selected, then fails loud below.
		if (!binResult.ok || fs.hasBin(path.join(install.dir, binResult.bin))) return true
		skipped.add(brokenCopyNotice(pkg, install))
		return false
	}
	const install = selectInstall(
		range,
		fs.findLocalInstalls(pkg),
		() => fs.findGlobalInstall(pkg),
		() => (roots.length > 0 ? fs.findRootInstalls(pkg, roots) : []),
		isUsable,
	)
	const notice = skipped.size > 0 ? [...skipped].join('\n') : undefined
	if (!install) return { kind: 'missing', pkg, range, bare, distTag: false, notice }

	const binResult = resolveBinPath(pkg, install.bin)
	if (!binResult.ok) return { kind: 'error', message: binResult.error, notice }
	const { version, dir } = install
	return { kind: 'installed', pkg, version, dir, bin: path.join(dir, binResult.bin), notice }
}

export interface RunSpecOptions {
	args: string[]
	roots: string[]
	localOnly: boolean
}

/** Resolves `spec` and runs what it names, or falls back to npx with the spec exactly as given. */
export function runSpec(
	spec: string,
	{ args, roots, localOnly }: RunSpecOptions,
	fs: RunFs,
): Exclude<RunOutcome, { kind: 'help' }> {
	const found = resolveSpec(spec, roots, fs)
	if (found.kind === 'error') return found
	if (found.kind === 'installed') return { kind: 'exit', code: fs.spawnBin(found.bin, args), notice: found.notice }

	const { pkg, range, bare, distTag } = found
	const withSkipped = (miss: string) => (found.notice ? `${found.notice}\n${miss}` : miss)
	if (localOnly) {
		const notice = distTag ? localOnlyDistTagNotice(pkg, range) : localOnlyMissNotice(pkg, range)
		return { kind: 'exit', code: 127, notice: withSkipped(notice) }
	}

	const code = fs.spawnNpx([bare ? pkg : `${pkg}@${range}`, ...args])
	const notice = distTag ? distTagNotice(pkg, range) : fallbackNotice(pkg, range)
	return { kind: 'exit', code, notice: withSkipped(notice) }
}

/** Runs `argv` (everything after `upx`). */
export function runUpx(argv: string[], fs: RunFs): RunOutcome {
	const parsed = parseArgv(argv)
	if (!parsed.ok) return { kind: 'error', message: parsed.error }
	if (parsed.args.help) return { kind: 'help', text: HELP_TEXT }

	const { spec, childArgs, localOnly, roots = [] } = parsed.args
	return runSpec(spec!, { args: childArgs, roots, localOnly }, fs)
}
