# @repobuddy/upx

## 0.3.1

### Patch Changes

- 6b777e4: Start faster: `semver` is bundled into the package instead of loaded as a dependency.
- 2d28ae9: Point repository, homepage, and bugs at spikyuni/upx.

## 0.3.0

### Minor Changes

- 76e409a: Add `--root <dir>` to search a folder outside `node_modules` and the global folder, such as an agent harness's plugin folder. The folder is the package itself, or holds it at `<dir>/<pkg>`. Repeat the flag for several. These folders come after local and global installs, and before `npx`. Without `--root`, `upx` finds the same copy as before.
- d116f35: Add a library API. `resolvePackage(spec, { roots })` finds the installed copy that `upx` would run, and `runPackage(spec, { args, roots, localOnly })` runs it. A Node program that depends on `@repobuddy/upx` no longer needs `upx` on `PATH`.
- 34368b4: Skip an installed copy whose bin file is missing, such as a package that was never built. `upx` crashed on such a copy. It now prints one line that names the copy, then tries the next one, then `npx`, or exits 127 under `--local-only`. The library returns that line as `notice`.

### Patch Changes

- 3241ff6: Stop the global lookup from contacting the registry. `upx` runs `npm root -g` to find global installs, and npm could use that call to check whether npm itself was out of date. That check is now off for the call, so `--local-only` makes no registry request.
- eedd9eb: Run a bin that lacks its execute bit. npm sets that bit when it installs a package, but a copy that npm did not install may not have it, and `upx` crashed with `EACCES`. It now runs the interpreter named in the bin's `#!` line.
- b8486b6: Include `CHANGELOG.md` in the published package.

## 0.2.0

### Minor Changes

- 29fadc1: Add `--local-only`, a leading flag that resolves exactly as `upx` always does — nearest local
  install, then global, range-checked — but never falls back to `npx` on a miss. It prints a one-line
  notice (`upx: no installed <pkg> ..., skipped npx (--local-only)`) and exits 127, the shell's
  "command not found" code, instead of downloading.
  
  This fits an agent skill's optional step: "if tool X is installed, ask it something; otherwise
  skip." Plain `upx` still costs a registry lookup or a download on a miss, which is wrong for a step
  that usually finds nothing installed. `command -v` misses repo-local installs and skips the version
  check entirely; `--local-only` gives the same local-first resolution as `upx`'s default path with a
  "not installed" signal a caller can branch on.
  
  A dist-tag spec (`pkg@next`) is always a miss under `--local-only` — a tag can't be matched against
  an installed version.

## 0.1.1

### Patch Changes

- 851d3da: Correct the `npx` per-call latency in the README. The prose claimed ~1s, contradicting the measurement table on the same page, which records a 315ms median on npm 12.

## 0.1.0

### Minor Changes

- 64f0f45: Extract `upx` from `universal-plugin` into its own package.
  
  `upx` is a generic local-first package runner: nothing about it is specific to building agent
  plugins, and its value proposition — install once globally, use everywhere in place of `npx` —
  depends on that global install being small and unopinionated. Shipping it as a second bin of
  `universal-plugin` meant `npm i -g universal-plugin` to get a runner word.
  
  Behavior is unchanged. The resolution algorithm, the fail-loud bin rules, the npx fallback and its
  notices, and the full test suite move across as they were.
  
  Install with `npm i -g @repobuddy/upx`. The `upx` bin on `universal-plugin` continues to work as a
  deprecated re-export and will be removed at its next major.

### Patch Changes

- 64f0f45: Only look up the global install when no local one satisfies the range.
  
  `runUpx` called `findGlobalInstall` eagerly, on every invocation, even when a local install already
  satisfied and the global result was then discarded. Locating the global root shells out to
  `npm root -g`, which costs a full npm start-up — measured at 75ms, comparable to everything else
  `upx` does put together.
  
  `selectInstall` now takes a thunk and calls it at most once, only after every local install has been
  ruled out. On the local-hit path — the one `upx` exists for — a call drops from 169ms to 106ms.
  
  Two unit tests pin the behavior so it cannot silently regress.
- 7e1ced7: Fix `upx` on Windows.
  
  - `bin/upx.mjs` handed `import()` an absolute path; on Windows the drive letter reads as a URL
    scheme, so every invocation died with `ERR_UNSUPPORTED_ESM_URL_SCHEME`. It now converts the path
    to a `file://` URL.
  - Windows never honours a `#!` line, so a package's JavaScript bin could not be spawned as a
    program. `upx` now reads the shebang and spawns the interpreter it names, mapping `node` to the
    Node already running.
  - `npm` and `npx` are `.cmd` shims on Windows, which only `cmd.exe` can interpret. `upx` resolves
    them through `PATH`/`PATHEXT` and, when it finds a batch shim, runs it through `cmd.exe` with
    arguments escaped so a caret range such as `tool@^1.0.0` survives cmd's re-parse intact.
