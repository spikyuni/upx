---
"@repobuddy/upx": minor
---

Add a library API. `resolvePackage(spec, { roots })` finds the installed copy that `upx` would run, and `runPackage(spec, { args, roots, localOnly })` runs it. A Node program that depends on `@repobuddy/upx` no longer needs `upx` on `PATH`.
