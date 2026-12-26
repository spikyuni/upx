---
"@repobuddy/upx": minor
---

Skip an installed copy whose bin file is missing, such as a package that was never built. `upx` crashed on such a copy. It now prints one line that names the copy, then tries the next one, then `npx`, or exits 127 under `--local-only`. The library returns that line as `notice`.
