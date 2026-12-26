---
"@repobuddy/upx": minor
---

Add `--root <dir>` to search a folder outside `node_modules` and the global folder, such as an agent harness's plugin folder. The folder is the package itself, or holds it at `<dir>/<pkg>`. Repeat the flag for several. These folders come after local and global installs, and before `npx`. Without `--root`, `upx` finds the same copy as before.
