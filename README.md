# upx

[![CI](https://github.com/cyber-civitas/upx/actions/workflows/ci.yml/badge.svg)](https://github.com/cyber-civitas/upx/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@repobuddy/upx)](https://www.npmjs.com/package/@repobuddy/upx)
[![License](https://img.shields.io/npm/l/@repobuddy/upx)](LICENSE)

A local-first package runner. `upx <pkg>@<range>` resolves a semver **range** against the copies
already installed on the machine and spawns that binary directly, falling back to `npx` only when
nothing installed satisfies it.

```sh
npm i -g @repobuddy/upx

upx semver@^7 --coerce v1.2
```

## Why

`npx <pkg>@<version>` pays roughly **300ms per call** — registry resolution plus spawn — *even when
the package is already in the npx cache*, and it never reuses a globally installed copy. That is
small once and expensive in aggregate: a script or an agent skill that shells out to a CLI dozens of
times per run spends seconds of its wall clock inside the runner.

| Path | Median | vs `npx` |
| --- | --- | --- |
| `npx <cli>@<version>` | 315ms | 1.0× |
| `pnpm exec <cli>` | 440ms | 0.7× |
| **`upx <cli>@<range>`** | **106ms** | **3.0×** |
| `node_modules/.bin/<cli>` | 68ms | 4.7× |

<sub>Node 26.7.0, npm 12.0.2, warm cache, median of 21 runs against `gherkin-cli`. Older claims of a
10× win were measured against a much slower npm — see
[Measurements](https://repobuddy.github.io/upx/concepts/measurements/) for the method, and re-run it
before quoting it.</sub>

Matching a **range** rather than an exact version is the point: one global install serves every
caller pinned to that major.

## How it resolves

1. **Parse** `<pkg>@<range>` on the last `@` at index > 0, so a scoped name survives
   (`@acme/cli@^1` → package `@acme/cli`, range `^1`). A bare name, or a trailing `@` with an empty
   range, means "any installed version".
2. **Classify.** A valid semver range drives local-first matching. A dist-tag (`latest`, `next`)
   cannot be matched against an installed `package.json`, so it goes straight to `npx`.
3. **Search** `node_modules` from the current directory up through its ancestors — nearest wins —
   then the package under `npm root -g`, then any [extra folders](#extra-folders) you name.
   A copy whose bin file is missing is skipped, with a line on stderr that names it.
4. **Resolve the bin** from `package.json`: a string `bin`, an object entry keyed by the package's
   unscoped name, or a single-entry object. Anything ambiguous is a **fail-loud** error; `upx` never
   guesses which binary to run.
5. **Spawn transparently**, or fall back to `npx` with the spec exactly as given and a one-line
   notice on stderr.

`upx` installs nothing. It is a transparent exec wrapper: the child owns stdout, stderr, and the exit
code.

## `--local-only`

Some steps are optional: "if tool X is installed, ask it something; otherwise skip." Plain `upx`
still finds the right copy when one exists, but on a miss it falls back to `npx`, which downloads on
a cold machine and costs a registry lookup even when it doesn't. `--local-only` skips that fallback:
it resolves exactly as `upx` always does — nearest local, then global, range-checked — and on a miss
it exits **127** instead of reaching for `npx`.

```sh
upx --local-only buddy-agent-harness@^1 governance show skill-design --overrides-only || use the default
```

`--local-only` must appear before the package spec; anything after the spec is the child's, `upx`'s
own included. A dist-tag (`@next`, `@latest`) is always a miss under `--local-only` — there's no
installed version to check a tag against.

## Extra folders

Some copies live outside `node_modules` and the global folder, such as a plugin an agent harness
installed. `--root <dir>` searches such a folder too:

```sh
upx --root ~/plugins/acme-cli/1.4.0 acme-cli@^1 build
```

The folder is either the package itself or one that holds it at `<dir>/<pkg>`. Its `package.json` name
must match, and its version must satisfy the range. A folder that does not exist is skipped. Repeat
`--root` to search several, in order. Extra folders come after local and global installs and before
`npx`, and like every `upx` flag, `--root` goes before the package spec.

## Use it from Node

A Node program can depend on `@repobuddy/upx` and call it directly, with no `upx` on `PATH`:

```js
import { resolvePackage, runPackage } from '@repobuddy/upx'

const result = runPackage('acme-cli@^1', {
	args: ['build'],
	roots: ['/path/to/plugins/acme-cli/1.4.0'],
	localOnly: true,
})
if (result.kind === 'error') console.error(result.message)
process.exitCode = result.code
```

| Function | Returns |
| --- | --- |
| `resolvePackage(spec, { roots })` | `{ kind: 'installed', pkg, version, dir, bin, notice? }`, `{ kind: 'missing', pkg, range, notice? }`, or `{ kind: 'error', message, notice? }`. Runs nothing. |
| `runPackage(spec, { args, roots, localOnly })` | `{ kind: 'exit', code, notice? }`, or `{ kind: 'error', code: 1, message, notice? }` when the spec or the package's bin is unusable. |

Every option is optional. Both functions resolve as the command does, and both are synchronous:
`runPackage` returns when the child exits, and the child inherits your program's stdio. With
`localOnly`, a miss is code **127**. The library prints nothing itself; `notice` is what the command
would print: a line for each broken copy it skipped, and one on a miss. `runPackage` throws only when the operating system cannot start the child.

## When not to use it

`upx` is a latency fix, not a correctness fix.

- **It trades reproducibility for speed, by design.** A range matches whatever satisfying copy is
  nearest, which may not be the version a caller was tested against. A stale global install that
  still satisfies the range wins silently.
- **Resolution depends on ambient state** — the current working directory and whatever is installed
  globally. Two calls from different directories in one run can legitimately resolve differently.
- **It is not ambient.** `npx` ships with npm. `upx` exists only after a global install, so anything
  that must work on a cold machine should stay on `npx <pkg>@<exact>`.
- **Dist-tags never get faster.** `@latest` and `@next` always fall through to `npx` and pay `upx`'s
  startup on top.

| Situation | Use |
| --- | --- |
| A CLI called many times per run, on a machine you set up | `upx <pkg>@^<major>` |
| Code shipped to unknown machines | `npx <pkg>@<exact>` |
| A dist-tag (`@latest`, `@next`) | `npx` |
| A declared dependency in your own package scripts | `node_modules/.bin`, via your package manager |
| A Node program that has to run another package's CLI | `runPackage` from `@repobuddy/upx` |
| The CLI exposes a library API and you control the call site | Import it in-process — no runner at all |
| An optional step: run a tool only if it's already installed, never download it | `upx --local-only <pkg>@<range>` (exit 127 means "not installed") |

## Documentation

[repobuddy.github.io/upx](https://repobuddy.github.io/upx) — the measurements and their method, the
full resolution algorithm, and the tradeoffs in detail.

## Naming

The package is scoped `@repobuddy/upx` because the unscoped `upx` name on npm belongs to a wrapper
around [UPX, the executable packer](https://upx.github.io/) — an unrelated tool. The **binary** this
package installs is still `upx`. If you also use the executable packer, the two will collide on
`PATH`; install only one of them globally.

## License

MIT
