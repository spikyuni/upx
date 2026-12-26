---
"@repobuddy/upx": patch
---

Run a bin that lacks its execute bit. npm sets that bit when it installs a package, but a copy that npm did not install may not have it, and `upx` crashed with `EACCES`. It now runs the interpreter named in the bin's `#!` line.
