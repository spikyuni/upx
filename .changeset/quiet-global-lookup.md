---
"@repobuddy/upx": patch
---

Stop the global lookup from contacting the registry. `upx` runs `npm root -g` to find global installs, and npm could use that call to check whether npm itself was out of date. That check is now off for the call, so `--local-only` makes no registry request.
