# Evidence

## Claim E01

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: @repobuddy/upx README (local checkout 0.2.0)
- URL: /home/unional/code/spikyuni/upx/packages/upx/README.md
- Type: maintainer write-up / source

Notes:
- `upx` is installed with `npm i -g @repobuddy/upx`. It resolves a semver range against local then
  global installs and falls back to `npx`. It installs nothing itself.
- Explicit: "It is not ambient. `npx` ships with npm. `upx` exists only after a global install."
- Dist-tags (`latest`, `next`) always fall through to `npx` and pay upx startup on top.
- Binary name is `upx`; npm package is scoped because unscoped `upx` is the executable packer.

## Claim E02

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: upx installation and tradeoffs docs
- URL: /home/unional/code/spikyuni/upx/apps/web/src/content/docs/getting-started/installation.md
- URL: /home/unional/code/spikyuni/upx/apps/web/src/content/docs/concepts/tradeoffs.md
- Type: maintainer write-up

Notes:
- Meant to be installed once, globally. A miss is slower than calling `npx` directly (measured
  701ms vs 315ms). Anything that must work on a machine you do not control should stay on
  `npx <pkg>@<exact>`.

## Claim E03

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: adopt-upx skill (universal-plugin 0.25.0)
- URL: /home/unional/.claude/plugins/cache/cyber-uni/universal-plugin/0.25.0/skills/adopt-upx/SKILL.md
- Type: source / skill

Notes:
- Prerequisite is `npm i -g @repobuddy/upx` on PATH. Rewriting skills to `upx` without the bin
  breaks that user. Fallback to `npx` only runs if the `upx` bin exists to invoke it.

## Claim E04

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: Agent Skills specification
- URL: https://agentskills.io/specification
- Type: spec

Notes:
- A skill is a directory with `SKILL.md`. Optional `scripts/`, `references/`, `assets/`.
- File references use relative paths from the skill root. The spec does not name install or
  discovery directories.

## Claim E05

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: Agent Skills client-implementation guide
- URL: https://github.com/agentskills/agentskills/blob/main/docs/client-implementation/adding-skills-support.mdx
- Type: spec / official docs

Notes:
- "The Agent Skills specification does not mandate where skill directories live (it only defines
  what goes inside them)." Recommends scanning a client-specific dir and `.agents/skills/` at
  project and user scope. Cloud/sandboxed agents do not see user-level skills unless provisioned.

## Claim E06

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: pnpm Agent Skills
- URL: https://pnpm.io/agent-skills
- Type: official docs

Notes:
- Added in pnpm 12.11.0. Packages ship `skills/<name>/SKILL.md`. Direct dependencies only; gated
  by `pnpm approve`. Default targets: existing workspace-root `.<name>/skills` dirs plus an
  env-mapped dir. `.agents/skills` only if it exists, `skills.dirs` lists it, or an env var maps
  to it.

## Claim E07

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: pnpm Agent Skills (current docs, 2026-12-20)
- URL: https://pnpm.io/agent-skills
- Type: official docs

Notes:
- Link name is now the skill directory name; `pnpm-<package>-<skill>` only on collision.
- Global installs now link approved skills into home agent skill directories (`pnpm approve -g`).
- This contradicts the October local research that said global installs never link (E21).

## Claim E08

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: vercel-labs/skills agent registry (skills 1.11.0, definitions.ts)
- URL: https://github.com/vercel-labs/skills/blob/main/src/agents/definitions.ts
- Type: source

Notes:
- 78 agent ids including `universal`. 57 use project `skillsDir: '.agents/skills'`. 21 do not.
- Claude Code: `.claude/skills`, `createProjectSkillsDirByDefault: true`.
- Default install: canonical `.agents/skills/<name>`, symlink non-universal agent dirs.

## Claim E09

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: vercel-labs/skills installer
- URL: https://github.com/vercel-labs/skills/blob/main/src/agents/installer.ts
- Type: source

Notes:
- `-g` writes `~/.agents/skills`. Universal agents share the canonical dir (no extra project
  link). Other non-universal agents skip creating a vendor project dir unless that agent's
  project root exists or the user selected the agent.

## Claim E10

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: Agent Skills spec (same as E04) plus client guide (E05)
- URL: https://agentskills.io/specification
- Type: spec

Notes:
- Combined with E05: following the open skill spec is following *shape*, not *install location*.
  "Always install as a skill" still needs a client-specific writer for harnesses that do not scan
  `.agents/skills`.

## Claim E11

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: Claude Code skills page
- URL: https://code.claude.com/docs/en/skills
- Type: official docs

Notes:
- Locations listed: enterprise/personal/project `.claude/skills`, nested, `--add-dir`, plugin
  `<plugin>/skills/`. Page does not mention `.agents/skills`. Plugin skills invoked as
  `/plugin-name:skill-name`. Matches harness-detection R6 (2026-10-20, still consistent).

## Claim E12

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: Zed Skills docs
- URL: https://zed.dev/docs/ai/skills
- Type: official docs

Notes:
- Only `~/.agents/skills/` and `<worktree>/.agents/skills/`. Deliberately does not scan vendor
  dirs. Opposite of Claude Code.

## Claim E13

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: Codex / ChatGPT skills docs
- URL: https://learn.chatgpt.com/docs/build-skills
- Type: official docs

Notes:
- Scans `.agents/skills` from cwd up to repo root, `~/.agents/skills`, admin `/etc/codex/skills`.
- Docs say local skill folders are for authoring; reusable distribution should use plugins.

## Claim E14

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: Agent Plugins Specification 1.1.0
- URL: https://github.com/agentplugins/agent-plugins-spec/blob/main/spec/1.1.0.md
- Type: spec

Notes:
- Skills discovered from plugin `skills/`, immediate children with `SKILL.md`.
- Manifest schema closed; unknown top-level fields ignored.
- Installation sources, marketplaces, enablement UX, and how skills are shown are client-owned
  (also agent-plugins.org).
- Clients launching plugin subprocesses MUST set `PLUGIN_ROOT` and `PLUGIN_DATA`. That is MCP
  and hooks, not the agent's interactive shell tool.

## Claim E15

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: Claude Code plugin skill naming; OpenAI plugin docs; Codex namespace.rs
- URL: https://code.claude.com/docs/en/skills
- URL: https://developers.openai.com/plugins/build/plugins
- Type: official docs | source

Notes:
- Claude Code: `/plugin-name:skill-name`. Codex qualifies plugin skills `{namespace}:{base_name}`.
- Combined identity must be ≤64 characters on OpenAI. A skill named `upx` inside plugin
  `cyber-agentkit` is not `/upx` on those two harnesses.

## Claim E16

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: universal-plugin CLI forwarder (ADR-0022)
- URL: /home/unional/.claude/plugins/cache/cyber-uni/universal-plugin/0.25.0/skills/init-universal-plugin/references/cli-forwarder.md
- Type: design record

Notes:
- Skills that run the plugin's own CLI call `node <this skill's folder>/scripts/<bin>.mjs`.
- Checkout: local bin. Installed copy: `npx -y <package>@<version>`.
- Rejects relying on PATH, hashbang, or executable bit. Launchers resolved bare only in Claude
  Code. cyber-agentkit skills already use this for `cyber-agentkit.mjs`.

## Claim E17

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: Microsoft APM install plugins / targets matrix (docs dated 2026-12-19)
- URL: https://microsoft.github.io/apm/reference/targets-matrix/
- Type: official docs

Notes:
- Loose skills: `.agents/skills` for many targets; Claude, Grok Build, and Kiro keep native dirs.
- Native plugins go to `.agents/plugins/<plugin>/` plus harness settings. `-g` is user-scope.
- Another growing per-harness catalog, not a spec-provided universal install.

## Claim E18

Date: 2026-12-20
Status: contradicts
Confidence: high

Source:
- Label: APM agent-skills target vs Claude Code skills page
- URL: https://microsoft.github.io/apm/reference/targets-matrix/
- URL: https://code.claude.com/docs/en/skills
- Type: official docs

Notes:
- APM says a `.agents/skills` bundle can be read by "any Skills-aware client (Codex, Copilot CLI,
  Claude Code, etc.)". Claude Code's page does not list `.agents/skills`. APM's own Claude target
  still deploys to `.claude/skills`.

## Claim E19

Date: 2026-12-20
Status: mixed
Confidence: medium

Source:
- Label: vercel-labs/skills Grok Build entry vs APM Grok target
- URL: https://github.com/vercel-labs/skills/blob/main/src/agents/definitions.ts
- URL: https://microsoft.github.io/apm/reference/targets-matrix/
- Type: source | official docs

Notes:
- `skills` lists Grok as project/global `.agents/skills` (legacy `.grok/skills`).
- APM deploys Grok skills to `.grok/skills/<name>/SKILL.md`.
- Resolved for Grok's own scanner by E22 (reads both); still a catalog disagreement.

## Claim E20

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: Agent Plugins 1.1 §9 environment; Agent Skills scripts/
- URL: https://github.com/agentplugins/agent-plugins-spec/blob/main/spec/1.1.0.md
- Type: spec

Notes:
- Neither spec defines installing a CLI onto PATH. Cross-harness CLI use in the sources is by
  path inside the skill (`scripts/`) or by a forwarder/`npx` fallback.

## Claim E21

Date: 2026-12-20
Status: mixed
Confidence: high

Source:
- Label: local package-manager-skills conclusion vs current docs
- URL: /home/unional/code/cyber-uni/cyber-agentkit/.research/package-manager-skills/conclusion.md
- Type: prior research

Notes:
- October 2026 research still right that Claude Code reads `.claude/skills` and that `skills add`
  uses a canonical `.agents/skills` copy.
- Stale: skills 1.7.4 vs 1.11.0; pnpm always prefixing `pnpm-<package>-<skill>`; pnpm having no
  global skill links; `skills-npm` as a current installer (now deprecated → `skills sync`).

## Claim E22

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: Grok Build skills user guide
- URL: /home/unional/.grok/docs/user-guide/08-skills.md
- Type: official docs

Notes:
- Scans `.grok/`, `.agents/`, `.claude/`, and `.cursor/` at cwd, each parent to repo root, and
  home. In each, reads `skills/` (nested SKILL.md allowed) and `commands/`.
- Native create path is `.grok/skills/` (project) or `~/.grok/skills/` (user).
- A `.agents/skills/upx` write is visible to Grok. A `.grok/skills` write is also visible.
- Plugin skills exist; collisions are qualified.

## Claim E23

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: @repobuddy/upx package.json
- URL: /home/unional/code/spikyuni/upx/packages/upx/package.json
- Type: source

Notes:
- `files`: LICENSE, README.md, bin, dist. No `skills/` directory is published. pnpm hoist and
  `skills sync` would not see an upx skill today.

## Claim E24

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: cyber-agentkit plugin.json and package.json
- URL: /home/unional/code/cyber-uni/cyber-agentkit/packages/cyber-agentkit/plugin.json
- Type: source

Notes:
- Plugin name `cyber-agentkit`. bin `cyber-agentkit`. Skills already forward to that bin via
  `scripts/*.mjs`. No `upx` skill. A plugin skill named `upx` would be `/cyber-agentkit:upx` on
  Claude Code and Codex (E15).

## Claim E25

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: plugin-dependencies conclusion
- URL: /home/unional/code/cyber-uni/cyber-agentkit/.research/plugin-dependencies-and-overrides/conclusion.md
- Type: prior research

Notes:
- Only Claude Code has a native plugin `dependencies` field. Cursor, Codex, Copilot CLI, and
  the rest of harness-detection R5 do not. A cyber-agentkit plugin cannot declare "requires upx
  plugin" in a way other harnesses honor.

## Claim E26

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: skill-resolution conclusion
- URL: /home/unional/code/cyber-uni/cyber-agentkit/.research/skill-resolution/conclusion.md
- Type: prior research

Notes:
- Every researched harness tells a loaded skill its folder (prompt text or SKILL.md path). None
  put the folder in an environment variable except Claude Code (`${CLAUDE_SKILL_DIR}`) and Gemini
  extension skills (`${extensionPath}`). A skill can run `node <its folder>/scripts/setup.mjs` if
  the instructions tell the agent to take the folder from what the harness gave it. Other skills
  cannot reliably point at that folder.

## Claim E27

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: antfu/skills-npm
- URL: https://github.com/antfu/skills-npm
- Type: official docs

Notes:
- Deprecated; merged into `npx skills sync`. Last behavior: always link `.agents/skills` plus
  detected agent dirs. Confirms npm-shipped `skills/` is a real distribution path, now owned by
  the `skills` CLI rather than a second tool.

## Claim E28

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: harness PATH/sandbox survey (this research, 2026-12-20)
- URL: see E-PATH notes in topic.md findings F12
- Type: official docs | issue thread | experiment

Notes:
- Unsandboxed Claude, Grok, Copilot, Gemini, OpenCode typically inherit some user PATH; nvm in
  interactive-only rc files is a recurring miss.
- Codex default `workspace-write` with network off: `npm i -g` to a home prefix and `npx` download
  fail until granted.
- OpenHands Docker: host global bin invisible; image has its own npm/npx.
- Grok this session: mise shims on PATH; `upx` not installed; login-profile capture is documented.
- A PATH bootstrap that ignores sandbox and version-manager layout will fail even when discovery
  succeeded.

## Claim E29

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: Agent Skills using-scripts guide
- URL: https://github.com/agentskills/agentskills/blob/main/docs/skill-creation/using-scripts.mdx
- Type: official docs

Notes:
- Instructs pinning `npx eslint@9.0.0` for one-off commands. Relative script paths from skill
  root. Self-contained scripts with inline deps. This is the spec-shaped way to ship *this
  skill's* CLI, not a shared PATH runner.

## Claim E30

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: buddy-agent-harness Claude Code judgment and init
- URL: /home/unional/.claude/plugins/cache/cyber-uni/buddy-agent-harness/2.2.0/skills/doctor-buddy-agent-harness/references/judgment/claude-code.md
- URL: /home/unional/.claude/plugins/cache/cyber-uni/buddy-agent-harness/2.2.0/skills/init-buddy-agent-harness/SKILL.md
- Type: source / skill
- Local: /home/unional/code/cyber-uni/cyber-agentkit/.claude/skills → ../.agents/skills

Notes:
- Canonical skills live in `.agents/skills/`. Claude Code is the one harness that needs a skills
  projection. `init` creates `.claude/skills → ../.agents/skills` (directory-level). Fallback is
  per-skill symlinks. `doctor` exists because a Windows clone with `core.symlinks=false` turns the
  committed link into a file and Claude Code then loads zero project skills with no warning.
- This is project-scope. User-scope on this machine is different: `~/.claude/skills` is a real
  directory with per-skill symlinks into `~/.agents/skills` for some skills, not a directory-level
  link. `npx skills add -g` writes that user Claude dir itself (E08, E09).
- `npx skills add` (project) copies into `.agents/skills/<name>` then symlinks `.claude/skills/<name>`
  to that copy. When `.claude/skills` is already a directory symlink to `.agents/skills`, that
  second link is the same inode as the canonical copy. Assumed to work (Q6, user 2026-12-20).

## Claim E31

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: This Grok Build 2.0.21 agent shell PATH / npm prefix probe
- URL: this session (GROK_AGENT=1, WSL2)
- Type: experiment

Notes:
- PATH order (first user dirs): `~/.local/share/pnpm/bin`, `~/bin`, `~/.local/bin`, mise shims, cargo, brew, then Grok `host-dist/bin`.
- `which node npm npx` → mise shims. `node -v` v24.24.0. `npm prefix -g` =
  `/home/unional/.local/share/mise/installs/node/24.24.0`. That `bin/` is **not** on PATH.
- `upx` is not on PATH. `npm i -g @repobuddy/upx` would write into that prefix and stay invisible
  in this unsandboxed shell. No install was performed.
- `upx` source bin is a 441-byte `#!/usr/bin/env node` wrapper.

## Claim E32

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: claude / herdr / grok install layout on this machine, plus vendor install docs
- URL: https://code.claude.com/docs/en/setup
- URL: https://herdr.dev/tui/docs/install/
- URL: /home/unional/.grok/docs/user-guide/01-getting-started.md
- Type: experiment | official docs

Notes:
- `~/.local/bin/claude` → `~/.local/share/claude/versions/2.1.353` (ELF, dynamically linked).
  Install: `curl -fsSL https://claude.ai/install.sh | bash`. Update: `claude update`.
- `~/.local/bin/herdr` is a static-pie ELF (~30MB). Install: `curl -fsSL https://herdr.dev/install.sh | sh`
  into `$HERDR_INSTALL_DIR` default `~/.local/bin`. Update: `herdr update` (SHA-256, atomic replace).
- `~/.local/bin/grok` and `agent` → `~/.grok/bin/agent-host`. Install: `curl -fsSL https://x.ai/cli/install.sh | bash`.
- All three are on this agent PATH because `~/.local/bin` is. None of them live in an npm global prefix.

## Claim E33

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: mise Node versions on this machine
- URL: `mise ls` in this session
- Type: experiment

Notes:
- Node installs present: 22.23.2, 22.23.3, 24.15.0, 24.21.0, 24.22.3, 24.23.0, 24.24.0 (this
  repo via `mise.toml`), 26.13.0. Each has its own `installs/node/<ver>/bin` global prefix.
- mise shims expose mise-managed npm packages (`npm:@google/gemini-cli` → `gemini`, etc.).
  Arbitrary `npm i -g` binaries do not get shims.
- An agent that starts under another Node, or Cursor's bundled Node, cannot see a global bin
  installed under 24.24.0. This is the multi-version complexity, independent of sandbox.

## Claim E34

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: upx hot-path source and Windows changelog
- URL: /home/unional/code/spikyuni/upx/packages/upx/src/run.ts
- URL: /home/unional/code/spikyuni/upx/packages/upx/src/fs.ts
- URL: /home/unional/code/spikyuni/upx/packages/upx/CHANGELOG.md (7e1ced7)
- Type: source

Notes:
- Hot path: parse argv and `<pkg>@<range>`; `semver.validRange` / `semver.satisfies` (npm
  `semver` ^7.8.1, the only runtime dependency); walk ancestor `node_modules`; JSON.parse
  `package.json`; resolve `bin`; `spawnSync` inherit stdio; on miss, `npx` or exit 127.
- POSIX spawn is a direct exec of the bin (kernel honours `#!`).
- Windows (shipped): no `#!`; read shebang and map `node` to `process.execPath`; `npm`/`npx`
  are `.cmd` shims only `cmd.exe` can interpret; `PATH`×`PATHEXT` walk; `^`-escape cmd
  metacharacters (twice for `.cmd`/`.bat`) so a caret range `tool@^1.0.0` is not eaten.
  Inlined from `cross-spawn` rather than depended on.
- Installer, `upx update`, and PATH doctor are not in this package today. They are the
  shell-shaped surface of B5, not the hot path.
- A POSIX `sh` runner can do the walk and `exec`. It cannot do `semver.satisfies` without
  a helper, and it cannot do the Windows cmd path.

## Claim E35

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: oxc-project/tsrs vs typenoon/tsn
- URL: https://github.com/oxc-project/tsrs
- URL: https://github.com/typenoon/tsn
- URL: https://tsn.build/
- URL: https://oxc.rs/blog/2026-12-18-tsrs-7-1
- Type: official docs / maintainer write-up

Notes:
- **tsrs** is Oxc's drop-in TypeScript 7 checker/compiler (typecheck + emit JS). It does not
  produce a native OS binary of the program under check.
- **tsn** is a static TypeScript-to-native compiler. Its front end is a fork of tsrs. Default
  `tsn build` goes through Forge; `--release` lowers to C (`gcc`/`clang -O2`). Claims
  unmodified npm packages and `node:*` (fs, child_process, etc.).
- tsn install: `curl -fsSL https://tsn.build/install.sh | sh` → `~/.local/bin`, same layout
  B5 wants for upx.
- tsn prebuilts: Linux x86_64/arm64 and macOS arm64. Roadmap: "Expand … to Windows."
- User said "rust/c/tsrs". If the intent is keep TypeScript and emit native, that is tsn
  (B5c), not tsrs.

## Claim E36

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: GitHub current home of upx
- URL: https://github.com/spikyuni/upx
- Local: `git remote -v` in `/home/unional/code/spikyuni/upx` → `https://github.com/spikyuni/upx.git`
- Type: experiment / official

Notes:
- Canonical GitHub repo is `spikyuni/upx`. `gh api repos/repobuddy/upx` and
  `repos/cyber-civitas/upx` both resolve to `spikyuni/upx` (redirect).
- npm `repository` of `@repobuddy/upx@0.2.0` still says `git+https://github.com/repobuddy/upx.git`
  with `directory: packages/upx`. Inspect.software flags that mismatch.
- README badges still name `cyber-civitas/upx` for CI.
- User said "move repobuddy/upx"; the transfer source is `spikyuni/upx`.

## Claim E37

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: cyber-uni decision 0009 and about page
- URL: /home/unional/code/cyber-uni/cyber-uni.github.io/src/content/docs/decisions/0009-cyber-uni-home.md
- URL: /home/unional/code/cyber-uni/cyber-uni.github.io/src/content/docs/about.md
- URL: /home/unional/code/cyber-uni/cyber-uni.github.io/src/content/docs/components.md
- Type: official docs (accepted decision)

Notes:
- 0009 (accepted 2026-10-20): "spikyuni stays with `upx`, `cynapse`, and its own `.github`."
  Org described as the home of the agent *plugins*. npm packages are unscoped cyber-* names.
- About page "What stays elsewhere": spikyuni keeps upx and cynapse. Components table: 
  "spikyuni holds cynapse and upx."
- An accepted record is never rewritten; a change of mind is a new record that supersedes.
- This session's taken direction (`cyber-uni/upx`, org = universal agentic tools) contradicts
  0009. Transfer is not done here. `transfer-repo-to-org` exists for the later pass (OIDC
  trusted publisher pins `owner/repo`; ruleset bypass actors empty after transfer).

## Claim E38

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: npm package name vs GitHub org; unscoped `upx` packer
- URL: https://www.npmjs.com/package/@repobuddy/upx
- URL: https://www.npmjs.com/package/upx (the packer)
- Type: official registry

Notes:
- Published name is `@repobuddy/upx`. Binary is `upx`. Unscoped `upx` is the Ultimate Packer
  for eXecutables, unrelated.
- cyber-uni packages on disk use both unscoped `cyber-agentkit` and scoped `@cyber-uni/…`
  (`project-tracker`, `self-improve`). 0009 said "npm package names are unscoped cyber-*
  names"; practice is mixed.
- After a GitHub move, keep `@repobuddy/upx` (0008 already kept the npm name across an org
  move) or publish `@cyber-uni/upx`. Cannot take unscoped `upx`.

## Claim E39

Date: 2026-12-20
Status: supports
Confidence: medium

Source:
- Label: tsn Windows and spawn fidelity
- URL: https://github.com/typenoon/tsn (Portability roadmap)
- Type: official docs

Notes:
- No evidence in this pass that tsn's `node:child_process.spawnSync` honours
  `windowsVerbatimArguments` or that compiling `semver` + `fs.ts` needs zero edits.
- Marked medium because it is an absence: B5c is plausible on Linux/macOS and unproven on
  the Windows path that E34 says the runner must keep.

## Claim E40

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: npm registry names, downloads, and callers of `@repobuddy/upx`
- URL: https://www.npmjs.com/package/@repobuddy/upx
- URL: https://api.npmjs.org/downloads/point/last-month/@repobuddy/upx
- URL: https://api.npmjs.org/downloads/point/last-week/@repobuddy/upx
- URL: https://www.npmjs.com/org/cyber-uni
- URL: https://www.npmjs.com/package/upx
- URL: /home/unional/.claude/plugins/cache/cyber-uni/universal-plugin/0.25.0/skills/adopt-upx/SKILL.md
- URL: /home/unional/code/cyberuni/universal-plugin/packages/universal-plugin/package.json
- Type: registry | source

Notes:
- `@repobuddy/upx` versions: 0.0.0, 0.1.0, 0.1.1, 0.2.0 (latest). Created 2026-09-08.
  Last-month downloads 4532 (2026-11-20–2026-12-19); last-week 964.
- Unscoped `upx` is published 1.0.6 (the packer wrapper). **S4 closed.**
- `@cyber-uni/upx`, `@cyberuni/upx`, `@spikyuni/upx`: registry 404 (unpublished).
- npm org `cyber-uni` org page lists 0 packages; `@cyber-uni/project-tracker@0.3.0` is on
  the registry. `@cyberuni/agent-harness@0.7.1` is the leftover cyber-agentkit name.
  `cyber-agentkit@2.29.0` is unscoped.
- Callers of the current name: `adopt-upx` (`npm i -g @repobuddy/upx`);
  `universal-plugin` dependency `"@repobuddy/upx": "^0.2.0"` plus a deprecated bin
  re-export; cyber-uni `.github` publish-gate allowlist includes `@repobuddy/upx`.
- [0008](https://cyber-uni.github.io/decisions/0008-spikyuni-home/) kept `@repobuddy/upx`
  when the GitHub org moved to spikyuni. A GitHub move to cyber-uni can do the same (S1)
  or take a new name (S2/S3), or stop publishing (S0). S0 is the lean once the runner is
  native.

## Claim E41

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: @antfu/ni (nlx — download & execute)
- URL: https://www.npmjs.com/package/@antfu/ni
- URL: https://github.com/antfu-collective/ni
- Local: /home/unional/code/unional/second-brain/stars/js-build.md
- Type: official docs / source

Notes:
- `nlx vitest` maps to `npx` / `yarn dlx` / `pnpm dlx` / `bunx` / `deno run npm:` / `nubx` /
  `aube dlx` from the lockfile or `packageManager` field via `package-manager-detector`.
- It does not download packages itself. It picks the agent and execs that agent's
  execute-once command.
- `--local` prefers an already-installed local binary (`pnpm exec` / `yarn exec`).
- With no lockfile, ni uses `defaultAgent` (prompt, or `NI_DEFAULT_AGENT`).
- Phase 2 for upx is this shape: detect, spawn, do not reimplement the registry client.
  Security (lifecycle scripts, cache, typosquatting) stays with npx/bunx/dlx.

## Claim E42

Date: 2026-12-20
Status: supports
Confidence: high

Source:
- Label: upx spec — npx fallback is the *target* package
- URL: /home/unional/code/spikyuni/upx/packages/upx/.agents/spec/README.md
- URL: /home/unional/code/spikyuni/upx/packages/upx/src/run.ts (`spawnNpx`)
- Type: source

Notes:
- On a miss, `upx` runs `npx <pkg>@<range> [args…]` with the spec *exactly as given*, then
  prints `upx: no installed <pkg> satisfies "<range>", using npx`.
- That `npx` is the target CLI (`semver`, `gherkin-cli`, …), not `@repobuddy/upx`.
- `npx -y @repobuddy/upx` is a different invocation: it distributes *upx*. Native + curl
  replace that one. Phase 1 keeps the first.
- `--local-only` already skips npx and exits 127. Unchanged in both phases.
