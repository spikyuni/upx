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
the upx package (repo `cyber-uni/upx`; npm today `@repobuddy/upx`, which currently ships
none). The skill is named `upx` everywhere. A plugin
skill would be `/cyber-agentkit:upx` on Claude Code and Codex, and plugin `dependencies` only exist
on Claude Code. The skill's job is bootstrap-if-missing, then `upx`. Other skills keep saying
`upx pkg@^major`; they must not point at this skill's `scripts/` (that forwarder pattern is for a
skill's *own* CLI, which cyber-agentkit already uses).

**Do not land setup on `npx cyber-agentkit@latest`.** `@latest` is a dist-tag; upx itself treats
those as always-miss and slower than calling `npx` directly. A named setup belongs on the upx
package (today `@repobuddy/upx`) and should install a self-contained CLI onto `~/.local/bin`
(plus `upx update`), not `npm i -g` and not a writer of 78 vendor skill folders. Skill
*discovery* still calls `npx skills add`.

**This work lives in upx, not cyber-agentkit.** cyber-agentkit is a consumer. The binary, the
curl installer, `upx update`, the PATH doctor, and `skills/upx/` all belong in this repository
(GitHub home: `cyber-uni/upx`, taken).

**Installer is shell; the runner is native (Q7).** Windows is required. The curl/`upx update`/
PATH-doctor surface is a POSIX `install.sh` (a `.ps1` sibling on Windows). The hot path is a
native rewrite (**B5a**, Rust or C): ancestor `node_modules`, JSON, `semver.satisfies`, and on
Windows shebang / `PATH`×`PATHEXT` / `cmd.exe` caret-escaping of `^` ranges (E34). **B5d**
(POSIX shell runner) is out. **B5b** (Node payload) is out: the call was native. **B5c** (tsn of
the current TypeScript) is parked: tsn has no Windows prebuilts (E35). `tsrs` is Oxc's checker,
not a native compiler. Rust vs C under B5a is implementation. Even a native `upx` still needs
Node to spawn JavaScript package bins; native is `upx`'s own startup.

**Move the repo to `cyber-uni/upx` and treat the org as universal agentic tools.** Taken.
Today's GitHub repo is `spikyuni/upx`; `repobuddy/upx` and `cyber-civitas/upx` already redirect.
[Decision 0009](https://cyber-uni.github.io/decisions/0009-cyber-uni-home/) parks `upx` in
spikyuni and describes cyber-uni as the agent-*plugin* org; a superseding record belongs on
that site, not in this topic. cynapse is separate work (Q9 closed). Transfer is a later
`transfer-repo-to-org` pass (OIDC pins `owner/repo`). The **binary** name stays `upx`.

**npm scope after the move is still open (Q8).** The GitHub move does not force a package
rename: [0008](https://cyber-uni.github.io/decisions/0008-spikyuni-home/) already kept
`@repobuddy/upx` across an org move. Unscoped `upx` is the packer (S4, closed). After B5 the
PATH bin does not care about the npm name; the name still matters for `npx -y <name>` cold
start, for shipping `skills/` on the registry, and for `adopt-upx` / `universal-plugin`
callers (~4.5k downloads last month, E40). Options: **S1** keep `@repobuddy/upx`, **S2**
publish `@cyber-uni/upx` only, **S3** publish `@cyber-uni/upx` and deprecate
`@repobuddy/upx`. Lean **S3** if the org story is the point; **S1** if zero caller churn is.

**"Always install as a skill" via `npx skills add` is enough for discovery, including Claude Code.**
(Q6 assumed: `skills add` on a buddy-agent-harness directory-level `.claude/skills` bridge works.)
It still leaves `upx` as `command not found` until the `~/.local/bin` bootstrap runs. Keep a
cold-start line: `npx -y @repobuddy/upx <same args>` when `command -v upx` fails *and* the
self-contained bin cannot be written.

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
  installer/update/PATH doctor: POSIX install.sh → ~/.local/bin  (herdr/claude; .ps1 on Windows)
  runner (hot path): native (Rust/C or tsn of current TS) or Node payload + launcher
    not POSIX sh, if Windows + semver.satisfies stay
  do not use npm i -g as the PATH strategy (Q1 failed)
  cold start: npx -y @repobuddy/upx <args>  (still Node/npx, for machines that refuse curl)
  even a native upx still needs Node to spawn JS package bins; native is upx's own startup

Layer B — skill (Agent Skills shape)
  cyber-uni/upx (today @repobuddy/upx)  →  skills/upx/SKILL.md   name: upx
  if command -v upx fails → run Layer A, else use upx
  optional scripts/setup.mjs (relative path, this skill only)

Layer C — install adapters (reuse, do not own)
  npx skills add … --skill upx [-g]
  pnpm: ship skills/upx so approve/hoist works
  plugin: only if someone wants marketplace install; do not make it the only path

Layer D — consumers
  other skills: `upx pkg@^major` (adopt-upx)
  fallback: `npx -y @repobuddy/upx pkg@^major`
  cyber-agentkit own CLI: keep forwarders
```

### Options (skill home)

| ID | Home | Typed form | When it is enough |
| --- | --- | --- | --- |
| **O1** | `skills/upx/` inside the upx package (`cyber-uni/upx`; npm today `@repobuddy/upx`) | `/upx` | Default. Matches the binary. Install with `npx skills add` (Claude Code included). pnpm and `skills sync` can see it. |
| **O2** | cyber-agentkit plugin skill | `/cyber-agentkit:upx` on Claude/Codex | Only if you want it bundled with the plugin; still does not put `upx` on PATH. |
| **O3** | A third plugin that only ships `/upx` | `/<that-plugin>:upx` on Claude/Codex | Extra marketplace surface; no PATH win over O1. |
| **O4** | No skill; AGENTS.md plus PATH | none | Harness-count independent, but agents follow skills better for bootstrap. |
| **O5** | Every consumer skill embeds an upx forwarder | n/a | Works without PATH; does not scale (N copies of the same script). |

Recommended from the evidence: **O1 + B5 + B5a**, with B4 as cold start and O4 as the AGENTS.md
line for machines that never load skills. Installer is shell; runner is native (Windows
required). O2 is optional duplication, not the source of truth. B1 is documented today and
should not be the agent-facing bootstrap. Repo home: **`cyber-uni/upx`** (taken). npm scope:
**Q8 / S1–S3** below.

### Options (bootstrap command)

| ID | Command | Fit |
| --- | --- | --- |
| **B1** | `npm i -g @repobuddy/upx` | What upx documents today. **Q1 failed here:** global prefix is not on PATH; eight Node versions. Reject as the PATH strategy. |
| **B2** | `npx cyber-agentkit@latest setup-upx` | Reject as the funnel. Dist-tag, wrong package. |
| **B3** | Skill-local `scripts/setup.mjs` that writes a shim onto a dir already on PATH | In-session form of B5. Prefer it call the same installer as curl, not `npm i -g`. |
| **B4** | `npx -y @repobuddy/upx` with no persist | Cold start where npx works. Pays the cost upx exists to avoid. Keep as fallback. |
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

Even a native `upx` still needs Node on PATH to spawn JavaScript package bins. Native is `upx`'s startup, not eliminating Node.

### Options (npm scope after `cyber-uni/upx`, Q8)

The **binary** is `upx` in every option. npm `upx` is the packer (1.0.6) — S4 is closed. `@cyber-uni/upx` and `@cyberuni/upx` and `@spikyuni/upx` are unpublished (E40). `@repobuddy/upx` is 0.2.0, four versions, ~4.5k downloads last month, ~1k last week. `universal-plugin` depends on `@repobuddy/upx@^0.2.0` and still ships a deprecated `upx` bin re-export. `adopt-upx` tells people `npm i -g @repobuddy/upx`. The cyber-uni publish-gate allowlist names `@repobuddy/upx`. The `@cyber-uni` npm org exists (0 packages listed on its org page; `@cyber-uni/project-tracker@0.3.0` is on the registry). `@cyberuni/agent-harness` is the leftover name of cyber-agentkit.

After B5, PATH does not read the npm name. The name still appears in:

1. Cold start: `npx -y <name> <args>` when curl cannot write `~/.local/bin`.
2. Skill distribution: `npx skills add` from the published package's `skills/upx/`.
3. Existing docs, allowlists, and the `universal-plugin` dependency.

| ID | npm name | What happens | Cost |
| --- | --- | --- | --- |
| **S1** | Keep `@repobuddy/upx` | GitHub moves; package name does not. Same as [0008](https://cyber-uni.github.io/decisions/0008-spikyuni-home/). Zero caller churn. | Package lives under `repobuddy` while the repo and org story are cyber-uni. |
| **S2** | `@cyber-uni/upx` only | New package; stop publishing the old name. Matches GitHub and the org. `@cyber-uni` already publishes other packages. | Breaks `npx -y @repobuddy/upx`, the `universal-plugin` dep, `adopt-upx`, the publish-gate allowlist, and every documented install line. |
| **S3** | Publish `@cyber-uni/upx`, deprecate `@repobuddy/upx` | New name is the source of truth. Old name keeps installing for a while (`npm deprecate` points at the new one; optional last releases that re-export or depend on the new package). | Two names until the deprecate window ends. Callers migrate once. |
| **S4** | Unscoped `upx` | — | **Closed.** Taken by the packer wrapper 1.0.6. |
| **S5** | `@spikyuni/upx` | Scope is reserved and empty. | Wrong org the moment GitHub moves to cyber-uni. |
| **S6** | `@cyberuni/upx` (no hyphen) | Empty; `@cyberuni/agent-harness` is the old toolkit name. | Old org. Do not reopen it for a new package. |

Lean: **S3** if declaring cyber-uni as universal agentic tools is the point of the move; **S1** if the GitHub transfer should not touch npm. S2 without a deprecate window is the same break S3 avoids. Do not pick S4–S6.

A native curl install makes S1 cheaper than it looks: most agent sessions will run `upx` from `~/.local/bin` and never type the npm name. The remaining typed name is the cold-start line and `npx skills add`. Those two lines are cheap to change in this repo; the expensive ones are `adopt-upx` and `universal-plugin`, which are other packages.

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
High on which npm names are taken or empty (E40). Medium on other harnesses' default shells.
Medium on S1 vs S3 as the npm-scope pick (Q8): the facts are solid, the product call is not.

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
- E40 / 0008 — keeping `@repobuddy/upx` (S1) is the precedent and avoids ~4.5k-download
  caller churn; that weakens an S2/S3-now pick.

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

## Thin evidence

- Live PATH after a global upx install in Claude Code, Codex, Cursor, Copilot (Q1 was probed only in this Grok shell).
- Rust vs C under B5a (semver crate and Windows spawn are well-trodden in Rust; C is smaller).
- How long to keep publishing `@repobuddy/upx` under S3, and whether those last releases re-export `@cyber-uni/upx` or only `npm deprecate`.
- Whether the `@cyber-uni` npm org can trusted-publish from `cyber-uni/upx` today (org page listed 0 packages; `@cyber-uni/project-tracker` is on the registry).
- Default-sandbox `npx -y @repobuddy/upx` (Q2).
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
- `@cyber-uni/upx` is published, or `@repobuddy/upx` is deprecated.
- mise (or npm) starts shimming arbitrary `npm i -g` bins onto PATH.
- cyber-agentkit starts calling `upx` from skills instead of forwarders.
