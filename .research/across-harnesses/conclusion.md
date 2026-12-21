# Conclusion — Making `upx` available across harnesses

## Last updated

December 2026

## Question

How should this repository make `upx` available to every agent harness — on PATH, and as a
`/upx` skill — without putting that work in cyber-agentkit?

## Verdict

Split the job. **Discovery** (the agent sees a skill) and **invocation** (the shell can exec `upx`)
are different products. The five install paths do not all produce both, so they should not share one
funnel.

**Invocation does not grow with harness count, but `npm i -g` is the wrong PATH.** `upx` must be a
command the agent shell can exec, like `git`. The open specs do not install binaries. **Q1 is
false on this machine:** `npm prefix -g` is a mise Node 24.24.0 prefix whose `bin/` is not on PATH.
Eight Node versions are installed. `npm i -g @repobuddy/upx` would land in that prefix and stay
invisible, including in this unsandboxed Grok shell. `~/.local/bin` *is* on PATH and is where
`claude`, `herdr`, and `grok` already live. A curl-installed self-contained CLI with `upx update`
matches that layout and is independent of which Node is active.

**Discovery does grow with harness count, and this design should not own that catalog.** Both open
specs leave install locations to clients. `.agents/skills` is a convention, not a mandate. Claude
Code still does not *read* `.agents/skills` itself — but that gap is already closed in this
ecosystem: `buddy-agent-harness init` makes `.claude/skills → ../.agents/skills`, and `npx skills
add` independently writes a Claude Code target (`createProjectSkillsDirByDefault: true`). Installing
`/upx` with `npx skills add` is therefore enough for Claude Code discovery. cyber-agentkit should
not grow a second copy of the 78-agent list.

**A standalone `/upx` skill is simpler than `/cyber-agentkit:upx`.** Put `skills/upx/` in
the git repo (`cyber-uni/upx`). The skill is named `upx` everywhere. A plugin skill would be
`/cyber-agentkit:upx` on Claude Code and Codex, and plugin `dependencies` only exist on
Claude Code. The skill's job is bootstrap-if-missing (curl), then `upx`. Other skills keep
saying `upx pkg@^major`; they must not point at this skill's `scripts/`.

**Do not land setup on `npx cyber-agentkit@latest`.** `@latest` is a dist-tag; upx itself treats
those as always-miss. Setup is the curl installer in this repository, not an npm package and
not a writer of 78 vendor skill folders. Skill *discovery* still calls `npx skills add`
against the GitHub repo.

**This work lives in upx, not cyber-agentkit.** cyber-agentkit is a consumer. The binary, the
curl installer, `upx update`, the PATH doctor, and `skills/upx/` all belong in this repository
(GitHub home: `cyber-uni/upx`, taken).

**Installer is shell; the runner is native (Q7).** Windows is required. The curl/`upx update`/
PATH-doctor surface is a POSIX `install.sh` (a `.ps1` sibling on Windows). The hot path is a
native rewrite (**B5a**, Rust or C): ancestor `node_modules`, JSON, `semver.satisfies`, and on
Windows shebang / `PATH`×`PATHEXT` / `cmd.exe` caret-escaping of `^` ranges (E34). **B5d**
(POSIX shell runner) is out. **B5b** (Node payload) is out: the call was native. **B5c** (tsn of
the current TypeScript) is parked: tsn has no Windows prebuilts (E35). `tsrs` is Oxc's checker,
not a native compiler. Rust vs C under B5a is implementation. Native is `upx`'s own startup.
Spawning a JavaScript *target* still needs a JS runtime on PATH; that is not a reason to
publish `upx` itself to npm.

**The npm package is not required once `upx` is native (Q8 → S0).** Two different `npx`
invocations get conflated (E42):

1. *Distributing upx:* `npx -y @repobuddy/upx` / `npm i -g @repobuddy/upx`. This is the
   package. Curl + GitHub Releases replace it.
2. *Miss fallback for the target:* `upx semver@^7` misses → `npx semver@^7`. Already in the
   spec. It does not need `upx` to be on the registry.

**Phase 1 (taken):** native binary; on a miss, spawn `npx` exactly as today. Cold start for
`upx` itself is curl, not `npx -y @repobuddy/upx` (B4 dropped). The `/upx` skill lives in the
git repo (`npx skills add cyber-uni/upx --skill upx`). Deprecate `@repobuddy/upx` with no
successor, or leave it frozen. **S1–S3 only if** you still want an npm channel for
skill-from-registry or a Node build for a platform you have not shipped a binary for.

**Phase 2 (stretch):** on a miss, pick the execute-once tool the way [`@antfu/ni`](https://github.com/antfu-collective/ni)
`nlx` does — `npx` / `bunx` / `pnpm dlx` / `yarn dlx` from lockfile or agent — rather than
reimplementing a registry client (E41). Security (lifecycle scripts, cache, typosquatting)
stays with the tool you spawn. Inlining a downloader is out of phase 2.

**Move the repo to `cyber-uni/upx` and treat the org as universal agentic tools.** Taken.
Today's GitHub repo is `spikyuni/upx`; `repobuddy/upx` and `cyber-civitas/upx` already redirect.
[Decision 0009](https://cyber-uni.github.io/decisions/0009-cyber-uni-home/) parks `upx` in
spikyuni and describes cyber-uni as the agent-*plugin* org; a superseding record belongs on
that site, not in this topic. cynapse is separate work (Q9 closed). Transfer is a later
`transfer-repo-to-org` pass (OIDC pins `owner/repo`). The **binary** name stays `upx`.

**npm scope (Q8): lean S0.** Do not publish a new package. Deprecate or freeze
`@repobuddy/upx`. S1–S3 stay as "keep an npm channel" options, not the default. Unscoped
`upx` remains the packer (S4). The binary name stays `upx`.

**"Always install as a skill" via `npx skills add` is enough for discovery, including Claude Code.**
(Q6 assumed: `skills add` on a buddy-agent-harness directory-level `.claude/skills` bridge works.)
Install from GitHub, not npm: `npx skills add cyber-uni/upx --skill upx`. It still leaves
`upx` as `command not found` until the `~/.local/bin` bootstrap runs. If curl cannot write,
the agent calls `npx <target>` directly — the documented "when not to use upx" path — not
`npx -y @repobuddy/upx`.

cyber-agentkit's role is consumer and optional recommender, not the home of the binary. Its own CLI
is already solved by ADR-0022 forwarders.

## Reference material

### What each install path actually delivers

| Path | Skill visible? | `upx` on PATH? | Grows with harnesses? |
| --- | --- | --- | --- |
| Agent plugin (`cyber-agentkit` skills/) | Yes, as `/cyber-agentkit:upx` on Claude Code and Codex; bare or colliding elsewhere | No | Per plugin client (install is client-owned) |
| Skill (`npx skills add`, APM) | Yes: canonical `.agents/skills` plus vendor dirs the installer knows; Claude Code included | No | Yes — 78 agents in `skills` today; do not reimplement |
| npm/pnpm/yarn/bun global | No | Yes, *if* the agent shell sees that prefix | No |
| Local pnpm dependency | Yes, into dirs that already exist or env-map; not default `.agents/skills` | Only if the bin is also linked onto a PATH the agent has | Yes (target dir set) |
| `npx` / `pnpx` | No | No (one-shot process) | No |

### Two layers

```text
Layer A — binary (harness-agnostic, Node-prefix-independent)
  installer/update/PATH doctor: POSIX install.sh → ~/.local/bin  (GitHub Releases; .ps1 on Windows)
  runner: native B5a
  phase 1 miss: spawn npx <target>@<range>   (already the spec; not npx @repobuddy/upx)
  phase 2 miss (stretch): detect bunx / pnpm dlx / yarn dlx / npx like @antfu/ni nlx
  no npm package of upx required

Layer B — skill (Agent Skills shape)
  skills/upx/SKILL.md in the git repo   name: upx
  if command -v upx fails → curl installer (Layer A), else use upx

Layer C — install adapters (reuse, do not own)
  npx skills add cyber-uni/upx --skill upx [-g]
  plugin: only if someone wants marketplace install; do not make it the only path

Layer D — consumers
  other skills: `upx pkg@^major` (adopt-upx)
  if upx missing: `npx pkg@^major` (not npx @repobuddy/upx)
  cyber-agentkit own CLI: keep forwarders
```

### Options (skill home)

| ID | Home | Typed form | When it is enough |
| --- | --- | --- | --- |
| **O1** | `skills/upx/` in the git repo (`cyber-uni/upx`) | `/upx` | Default. Matches the binary. `npx skills add cyber-uni/upx --skill upx` (Claude Code included). No npm package required. |
| **O2** | cyber-agentkit plugin skill | `/cyber-agentkit:upx` on Claude/Codex | Only if you want it bundled with the plugin; still does not put `upx` on PATH. |
| **O3** | A third plugin that only ships `/upx` | `/<that-plugin>:upx` on Claude/Codex | Extra marketplace surface; no PATH win over O1. |
| **O4** | No skill; AGENTS.md plus PATH | none | Harness-count independent, but agents follow skills better for bootstrap. |
| **O5** | Every consumer skill embeds an upx forwarder | n/a | Works without PATH; does not scale (N copies of the same script). |

Recommended from the evidence: **O1 + B5 + B5a + S0**, phase 1 miss = spawn `npx`. O4 is the
AGENTS.md line for machines that never load skills. B4 (`npx -y @repobuddy/upx`) is not a
bootstrap for a native binary. O2 is optional duplication. Repo home: **`cyber-uni/upx`**
(taken). Phase 2 miss-dispatcher is stretch.

### Options (bootstrap command)

| ID | Command | Fit |
| --- | --- | --- |
| **B1** | `npm i -g @repobuddy/upx` | What upx documents today. **Q1 failed here:** global prefix is not on PATH; eight Node versions. Reject as the PATH strategy. |
| **B2** | `npx cyber-agentkit@latest setup-upx` | Reject as the funnel. Dist-tag, wrong package. |
| **B3** | Skill-local `scripts/setup.mjs` that writes a shim onto a dir already on PATH | In-session form of B5. Prefer it call the same installer as curl, not `npm i -g`. |
| **B4** | `npx -y @repobuddy/upx` with no persist | Distributes *upx* via npm. **Dropped** once the runner is native (S0). The miss path is `npx <target>`, not this. |
| **B5** | `curl -fsSL …/install.sh \| sh` into `~/.local/bin`, plus `upx update` | Matches claude/herdr/grok on this machine. Independent of which Node is active. **Preferred PATH strategy.** Installer is shell. Runner is **B5a**. |

### Options (runner packaging, under B5)

| ID | Runner | Fit |
| --- | --- | --- |
| **B5a** | Rewrite the hot path in Rust or C; ship a native ELF (and a Windows binary) | **Taken (Q7).** Windows required. Matches herdr. Full control of cmd spawn and semver. Rust vs C is implementation. |
| **B5b** | Versioned Node payload + shell launcher (claude layout) | Windows already shipped, but not native. **Rejected (Q7).** |
| **B5c** | Keep TypeScript; compile with **tsn** (tsrs fork → native) | No Windows prebuilts. **Parked** until tsn can emit a Windows `upx`. |
| **B5d** | POSIX shell for the runner too | No Windows cmd/PATHEXT/caret, no `semver.satisfies`. **Rejected (Q7).** |

### Feature vs implementation (why not one language for both)

| Feature | POSIX `sh` | Native (Rust/C) | tsn of current TS (B5c) | Node payload (B5b) |
| --- | --- | --- | --- | --- |
| `curl \| sh` / `upx update` / PATH doctor | **Yes** | Overkill | Overkill | Shell wraps it |
| Ancestor `node_modules` walk | Yes | Yes | Yes | Yes |
| `JSON.parse` package.json | jq/python | serde | yes | yes |
| `semver.satisfies` / `validRange` | No (or a subset) | `semver` crate | if tsn compiles `semver` | existing dep |
| POSIX spawn | `exec` | yes | if `spawnSync` works | `spawnSync` |
| Windows shebang / PATHEXT / `cmd.exe` `^` | **No** | rewrite | tsn has **no Windows prebuilts** | **already shipped** |
| Keep TypeScript source | no | no | **yes** | yes |
| `upx`'s own cold start | ~ms | ~ms | ~ms | Node VM (part of 106ms vs 68ms `.bin`) |

A native `upx` still needs a JS runtime on PATH to *spawn a JavaScript target bin*, and phase 1
needs `npx` on PATH for a miss. Neither requires publishing `upx` to npm.

### Phases (miss path)

| Phase | Miss behaviour | Status |
| --- | --- | --- |
| **P1** | Spawn `npx <pkg>@<range>` exactly as the spec does today | **Taken.** No registry client inside upx. |
| **P2** | Detect the execute-once tool (`npx` / `bunx` / `pnpm dlx` / `yarn dlx`) like `@antfu/ni` `nlx`, then spawn it | Stretch. Do not download packages inside upx. Security and cache stay with the chosen tool. |

### Options (npm scope after `cyber-uni/upx`, Q8)

The **binary** is `upx` in every option. npm `upx` is the packer (1.0.6) — S4 is closed.
`@repobuddy/upx` is 0.2.0, ~4.5k downloads last month (E40). Those downloads are people
installing *upx via npm*, which curl replaces.

After B5a + P1, PATH does not read an npm name of `upx`. Remaining reasons to keep a package
are optional: skill-from-registry, pnpm skill hoist, a Node build for a platform with no
binary. Skill install from GitHub does not need them.

| ID | npm name | What happens | Cost |
| --- | --- | --- | --- |
| **S0** | No successor package. Deprecate or freeze `@repobuddy/upx` | Curl + GitHub Releases + `skills/` in git. **Lean.** Matches native P1. | `adopt-upx` and `universal-plugin`'s `@repobuddy/upx` dep must point at curl / drop the dep. ~4.5k npm installs/month move to curl. |
| **S1** | Keep `@repobuddy/upx` | GitHub moves; keep publishing a Node (or empty) package. Same as [0008](https://cyber-uni.github.io/decisions/0008-spikyuni-home/). | An npm channel you no longer need for the runner. |
| **S2** | `@cyber-uni/upx` only | New package; stop the old name. | Same work as S3 without a deprecate window. |
| **S3** | Publish `@cyber-uni/upx`, deprecate `@repobuddy/upx` | New npm channel plus a migrate path. | Two names. Only if you still want npm. |
| **S4** | Unscoped `upx` | — | **Closed.** Taken by the packer wrapper 1.0.6. |
| **S5** | `@spikyuni/upx` | Scope is reserved and empty. | Wrong org the moment GitHub moves to cyber-uni. |
| **S6** | `@cyberuni/upx` (no hyphen) | Empty; `@cyberuni/agent-harness` is the old toolkit name. | Old org. Do not reopen it for a new package. |

Lean: **S0**. S1–S3 only if an npm channel is still wanted. Do not pick S4–S6. `adopt-upx`
and `universal-plugin` change in those packages: install line becomes curl; drop the
`@repobuddy/upx` dependency.

### Why "always a skill" does not finish the job

1. Claude Code discovery is already covered: `npx skills add` writes `.claude/skills`, and
   `buddy-agent-harness` repos already symlink `.claude/skills → .agents/skills` (E11, E30). Do not
   treat that as remaining design work.
2. Sandboxed / container agents do not see `~/.agents/skills` unless provisioned (E05, OpenHands Docker).
3. A discovered skill that says `upx …` still needs the binary (E03, E28).
4. Other skills cannot call this skill's `scripts/` by a stable path (E16, E26).

### Q1 probe (this Grok agent shell, 2026-12-20)

`npm i -g @repobuddy/upx` would **not** put `upx` on PATH here.

| Location | On this agent PATH? | What lives there |
| --- | --- | --- |
| `$(npm prefix -g)/bin` = `~/.local/share/mise/installs/node/24.24.0/bin` | **No** | node, npm, npx, ni, … — no `upx` |
| mise shims `~/.local/share/mise/shims` | Yes (4th) | mise-managed tools (`gemini`, `crush`, `node`) — not arbitrary `npm i -g` bins |
| pnpm global `~/.local/share/pnpm/bin` | Yes (1st) | pnpm, pnpx — almost empty |
| `~/.local/bin` | Yes (3rd) | `claude` (symlink into versions/), `herdr` (static ELF), `grok`/`agent` |

Node installs via mise: 22.23.2, 22.23.3, 24.15.0, 24.21.0, 24.22.3, 24.23.0, 24.24.0 (this repo), 26.13.0. Each has its own global prefix. An agent that starts under another version, or Cursor's bundled Node, cannot see a global bin from 24.24.0.

`upx` is a 441-byte Node wrapper (`#!/usr/bin/env node`) plus `dist/`. It still needs Node on PATH to spawn package bins. Self-contained install is about **finding `upx`**, not eliminating Node.

### PATH / sandbox snapshot (defaults)

| Harness | Typical PATH inherit | Default sandbox | `npm i -g` in-session | `npx` in-session |
| --- | --- | --- | --- | --- |
| Claude Code | Mixed; docs source rc | Off | Home prefix may fail if sandbox on | Needs network allow if sandbox on |
| Cursor | Snapshot + non-interactive; bundled Node bugs | Optional | Policy-dependent | Policy-dependent |
| Grok Build | Login-profile capture; this session had mise shims | Off | `strict` cannot read `~/.nvm`; home prefix outside workspace writes | `restrict_network` blocks |
| Codex | Inherit parent; `bash -lc` can rebuild PATH | On (`workspace-write`, network off) | Home prefix not writable | No until network granted |
| Copilot CLI | Mixed; short-PATH bugs, one closed | Off | Sandbox: PATH dirs read-only | Unsandboxed yes |
| OpenCode | Non-interactive; nvm-in-rc misses | None | Host yes if prefix writable | Host yes |
| Gemini CLI | `bash -c` inherits process PATH | Off (`--yolo` on) | Docker image has no host globals | Docker default image may lack npx |
| OpenHands Docker | Container PATH, host PATH not forwarded | Container | Image prefix, not host | Image npx |

## Confidence

High on the spec split, skill-folder map, installer catalogs, plugin namespacing, upx's own
"not ambient" contract, **Q1 on this Grok shell**, the **installer=shell / runner=native
(B5a)** split (E34, Q7), and the **current GitHub home** (`spikyuni/upx`, E36). High on 0009
currently parking `upx` in spikyuni (E37) — the move to `cyber-uni/upx` is a taken direction.
High on which npm names are taken or empty (E40), and on the **two `npx` roles** (E42): miss
fallback does not need an upx package. Medium on other harnesses' default shells. Phase 2
detector details (which lockfile, bun with no lockfile) are thin.

## Strongest support

- E04, E05, E14 — both open specs define package *shape* and leave install to clients.
- E11, E12, E22, E30 — Claude Code, Zed, and Grok disagree on where a "universal" skill lives;
  this repo (and buddy-agent-harness generally) already bridges Claude via
  `.claude/skills → .agents/skills`; `npx skills add` also writes Claude's dir.
- E08, E09, E17 — `skills` (78 agents) and APM already maintain the growing list.
- E01, E02, E03 — upx is a PATH bin and is not ambient; adopt-upx already documents `npm i -g`.
- E31, E32, E33 — Q1 failed here; claude/herdr/grok already use `~/.local/bin`; eight Node versions.
- E34 — runner features: ancestor walk, JSON, `semver.satisfies`, Windows cmd/PATHEXT/caret.
- E35 — `tsrs` is a checker; tsn is TS→native; tsn has no Windows prebuilts.
- E36, E37 — GitHub home is `spikyuni/upx`; 0009 parks it there; this session reverses that.
- E40 — `@repobuddy/upx` downloads and callers; `@cyber-uni/upx` unpublished; unscoped `upx` taken.
- E41 — `@antfu/ni` `nlx` is the prior art for P2: detect agent, spawn `npx`/`bunx`/`dlx`.
- E42 — miss fallback is `npx <target>`, not `npx @repobuddy/upx`.
- E15, E16, E25, E26 — plugin namespacing, forwarders for *own* CLIs, no cross-harness plugin
  dependencies, no env var for skill folder on most harnesses.
- E23, E24 — neither package ships an `upx` skill today.

## Strongest counterevidence

- E18 — APM claims `.agents/skills` is enough for Claude Code; Claude's own docs say otherwise.
  In this ecosystem that contradiction is already papered over by the buddy-agent-harness bridge
  and by `npx skills add`, so it does not block O1.
- E-PATH mixed issues (Claude 43867, Codex nvm, Cursor empty PATH) — a PATH-only design (O4/B1)
  has failed in production for other bins; a skill that only says `npm i -g` will hit the same.
- Codex docs prefer plugins for reusable distribution (E13), which pulls toward O2/O3 for that
  one harness.
- If most new harnesses scan `.agents/skills` (57 of 78 in `skills` already), the catalog tax is
  concentrated on holdouts, not on "every harness".
- E40 / 0008 — keeping `@repobuddy/upx` (S1) avoids caller churn; under S0 that churn is
  real (`adopt-upx`, `universal-plugin`) and has to be paid in those packages.
- Codex default sandbox: phase 1 miss still needs network for `npx` (same as today).

## Not supported

- That `npx cyber-agentkit@latest setup-upx` is a single place that makes `upx` available on every
  harness.
- That following the open skill spec or open plugin spec installs anything.
- That shipping `/upx` only as a skill puts `upx` on PATH.
- That a cyber-agentkit plugin `dependencies` entry can require upx on Cursor, Codex, or Copilot
  CLI.
- That pnpm always hoists into `.agents/skills`.
- That every harness's agent shell sees `npm i -g` bins.
- That `npm i -g @repobuddy/upx` puts `upx` on PATH in this Grok agent shell (Q1, E31).
- That a POSIX shell can implement the runner on Windows (caret ranges through `cmd.exe`, E34).
- That `tsrs` compiles TypeScript to a native binary (E35: that is tsn).
- That moving the GitHub repo can wait on 0009 remaining true (E37: a new record is required).
- That a GitHub move requires an npm rename (0008 kept `@repobuddy/upx`; S1 is valid).
- That unscoped `upx` is available (S4, packer 1.0.6).
- That a native `upx` must be published to npm in order to fall back to `npx` (E42).
- That phase 2 should download packages itself rather than spawn `npx`/`bunx`/`dlx` (E41).

## Thin evidence

- Live PATH after a global upx install in Claude Code, Codex, Cursor, Copilot (Q1 was probed only in this Grok shell).
- Rust vs C under B5a (semver crate and Windows spawn are well-trodden in Rust; C is smaller).
- Phase 2 agent detection at a cwd with no lockfile (ni prompts or uses `defaultAgent`).
- Whether `npx skills add owner/repo --skill upx` from GitHub is enough without an npm `skills/` package (assumed; vercel-labs/skills already installs from GitHub).
- Default-sandbox `npx <target>` on a miss (Q2, retargeted off `@repobuddy/upx`).
- Whether Grok's typed `/upx` collides with a plugin skill of the same name (Q5).
- Windows `npx.cmd` / PATHEXT / PowerShell execution policy per harness.
- `npx skills add` onto a buddy-agent-harness directory-level `.claude/skills` bridge (Q6, assumed).
- Whether Claude Code has started scanning `.agents/skills` in a build newer than the fetched
  docs page.
- OpenHands CLI vs Docker vs LocalWorkspace mix on real installs.

## Recheck triggers

- Claude Code documents `.agents/skills` (would weaken the Claude special case).
- Agent Skills spec names a mandatory discovery path.
- Agent Plugins spec adds an install or PATH-bin field.
- `npx skills` agent list jumps, or Grok's entry stops matching Grok's own scanner.
- Codex default sandbox allows network or home-prefix writes.
- This repo ships a `skills/` folder, a curl installer, or `upx update`.
- tsn ships Windows prebuilts (would reopen B5c).
- A new cyber-uni decision supersedes 0009's "spikyuni stays with upx" (org site, not this topic).
- `spikyuni/upx` is transferred to `cyber-uni/upx`.
- `@repobuddy/upx` is deprecated with no successor (S0), or a successor is published (reopens S1–S3).
- mise (or npm) starts shimming arbitrary `npm i -g` bins onto PATH.
- cyber-agentkit starts calling `upx` from skills instead of forwarders.
