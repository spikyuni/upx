# Making upx available across harnesses (December 2026)

## Question

How should this repository make `upx` available to every agent harness — on PATH, and as a
`/upx` skill — without putting that work in cyber-agentkit?

## Scope

In scope:

- The five install paths named in the prompt, and what each actually delivers.
- The hypothesis that they should funnel into `npx cyber-agentkit@latest setup-upx`, with
  `/cyber-agentkit:upx` (prompted as `/cyber-agent:upx`) calling that setup as needed.
- The alternative that `/upx` lives outside cyber-agentkit and is always installed as a skill.
- Open Agent Skills spec and Open Agent Plugins spec: what they settle, and what they leave to
  clients.
- How existing installers (`npx skills add`, pnpm agent-skills, APM, universal-plugin forwarders)
  already solve or fail the "ever-increasing harnesses" problem.
- PATH, sandbox, and non-interactive shell facts that decide whether a global `upx` bin is visible.

Out of scope:

- Implementing setup, shipping a skill, transferring the repo, or rewriting the runner in
  Rust or C.
- Rewriting `adopt-upx` or `universal-plugin`.
- Writing a decision record that supersedes 0009 (that lives on the cyber-uni site).
- cynapse (Q9 closed: separate work).

Prior local research this topic builds on (not re-litigated):

- `.research/package-manager-skills` — where pnpm and `npx skills` write (stale on some 2026-12
  details; see E21).
- `.research/skill-resolution` — plugin skill folders, namespacing, how a skill learns its folder.
- `.research/plugin-dependencies-and-overrides` — only Claude Code has plugin `dependencies`.
- `.research/harness-detection` R4/R6 — skill naming and skill directories.
- `.research/machine-wide-content` — no harness installs plugins machine-wide by default.

## Source angles

- Open specs (Agent Skills, Agent Plugins 1.1) and their client-implementation guides.
- Installer prior art (`vercel-labs/skills`, pnpm agent-skills, antfu/skills-npm, Microsoft APM).
- `upx` contract and universal-plugin CLI forwarder (ADR-0022).
- Harness PATH / sandbox / non-interactive shells.

## Findings

### Two problems, not one

**F1.** "Make a CLI available" mixes *discovery* (the agent sees a skill or instruction that
mentions `upx`) with *invocation* (the agent shell can exec the `upx` binary). The five install
paths do not all produce both. A plugin or skill install does not put `upx` on PATH. A global npm
install does not register a skill. `npx` does neither persistently.

**F2.** The ever-increasing harness problem is almost entirely discovery. Invocation is a PATH and
sandbox problem that does not grow a vendor-folder list. `git` and `npx` are already available this
way; `upx` is the same kind of thing, except it is not ambient (E01, E02).

### Open specs do not install

**F3.** Agent Skills defines what sits *inside* a skill directory (`SKILL.md`, optional `scripts/`,
`references/`, `assets/`). It does not name discovery folders. `.agents/skills` is a
client-implementation convention (E10, E11).

**F4.** Agent Plugins 1.1 defines plugin shape (`plugin.json` + `skills/` as immediate children).
Installation, marketplaces, and enablement are client-owned. The manifest schema is closed; there
is no field that means "install this CLI onto PATH". `PLUGIN_ROOT` is for plugin *subprocesses*
(MCP, hooks), not the agent's shell (E14, E20).

**F5.** Claude Code still does not *read* `.agents/skills` (E11, harness-detection R6). That is a
harness fact, not remaining design work here. `buddy-agent-harness init` writes
`.claude/skills → ../.agents/skills` (E30); this checkout has that link. `npx skills add`
independently special-cases Claude Code and creates `.claude/skills` even when `.claude/` is
missing (E08). Installing `/upx` with `npx skills add` is therefore enough for Claude Code
discovery. Zed still reads *only* `.agents/skills` (E12). Grok Build scans `.grok/`, `.agents/`,
`.claude/`, and `.cursor/` (E22).

**F6.** Plugin skills are namespaced on Claude Code and Codex (`/plugin:skill`). A shared runner
shipped only as a cyber-agentkit plugin skill is `/cyber-agentkit:upx` there, and `/upx` (or a
collision) elsewhere (E15, harness-detection R4).

### Existing installers already keep the growing list

**F7.** `npx skills add` (skills 1.11.0) copies into `.agents/skills/<name>` and symlinks
non-universal agent dirs. The registry has 78 agent ids; 57 share project `.agents/skills`; 21 do
not, including Claude Code, which is special-cased to create `.claude/skills` even when `.claude/`
is missing (E-DIST-01–03). Rebuilding that catalog inside cyber-agentkit duplicates work that
already exists and already lags (Grok: `skills` says `.agents/skills`, APM says `.grok/skills`;
Grok's own docs scan both) (E19, E22).

**F8.** pnpm 12.11+ links approved dependency skills into existing `.<name>/skills` dirs plus an
env-mapped dir. It does not default to `.agents/skills`. Global installs now can link into home
agent dirs (this changed since the October research) (E06, E07, E21).

**F9.** A skill that runs *its own* CLI should not rely on PATH. universal-plugin ADR-0022 has
skills call `node <this skill's folder>/scripts/<bin>.mjs`, which in a checkout runs the local bin
and otherwise `npx -y <package>@<version>`. cyber-agentkit skills already do this for
`cyber-agentkit` (E16). That pattern does not scale to a *shared* runner: every consumer skill
would need a copy of the forwarder.

### upx's contract

**F10.** `@repobuddy/upx` 0.2.0 documents itself as a global PATH bin via `npm i -g`. It installs
nothing itself. It searches local `node_modules` then `npm root -g`, then falls back to `npx`. Dist-tags
(`@latest`) always miss. The published package currently ships no `skills/` folder (E23). The binary
is a 441-byte `#!/usr/bin/env node` wrapper (E31).

**F11.** `npx cyber-agentkit@latest setup-upx` uses a dist-tag, couples the runner to
cyber-agentkit, and pays the cost upx was built to avoid for the bootstrap itself. The binary
already has a one-shot form: `npx -y @repobuddy/upx`.

### PATH is the hard remaining problem

**F12.** **Q1 is false on this Grok agent shell.** `npm prefix -g` is
`~/.local/share/mise/installs/node/24.24.0`; that `bin/` is not on PATH. Eight Node versions are
installed. mise shims are on PATH and expose mise-managed npm packages (`gemini`, `crush`), not
arbitrary `npm i -g` bins. `~/.local/bin` is on PATH and already holds `claude`, `herdr`, and
`grok` (E31, E32, E33).

**F13.** A curl-installed self-contained CLI (`curl … | sh` → `~/.local/bin`, plus `upx update`)
matches claude/herdr/grok. It is independent of which Node is active. `upx` still needs Node at
runtime to spawn package bins; self-contained is about finding `upx`, not eliminating Node.

**F14.** Split installer from runner. The installer, `upx update`, and PATH doctor are shell
(herdr/claude). **Q7 taken:** Windows is required, so the runner is native (**B5a**, Rust or C).
B5b (Node payload) and B5d (POSIX `sh`) are out. B5c (tsn) is parked: no Windows prebuilts
(E35). `tsrs` is a checker, not this.

**F15.** The GitHub repo is `spikyuni/upx` today (`repobuddy/upx` and `cyber-civitas/upx`
redirect). The taken direction is `cyber-uni/upx` as a universal agentic tool. 0009 currently
parks it in spikyuni; a superseding record is org-site work, not this topic. cynapse is
separate. Transfer is a later `transfer-repo-to-org` pass.

**F16.** Two `npx` roles (E42). Miss fallback is `npx <target>` and does not need `upx` on
npm. Distributing `upx` via npm is what curl replaces. **Q8 lean S0:** no successor package;
deprecate or freeze `@repobuddy/upx`. S1–S3 only if an npm channel is still wanted.

**F17.** Phase 1 miss: spawn `npx` (taken). Phase 2 stretch: detect `npx`/`bunx`/`dlx` like
`@antfu/ni` `nlx` (E41); do not implement a registry client inside upx.

## Contradictions

- APM's `agent-skills` target claims `.agents/skills` is readable by Claude Code; Claude Code's
  own skills page does not list that path (E18).
- `npx skills` lists Grok Build as `.agents/skills`; APM deploys Grok skills to `.grok/skills`;
  Grok docs scan both (E19, E22).
- Claude Code docs say the Bash tool sources `~/.zshrc`/`~/.bashrc`; older issues report a
  minimal PATH (E-PATH-01 vs E-PATH-02).
- October `package-manager-skills` research vs current pnpm/`skills` docs on link names, global
  installs, and `skills` version (E21).
- [Decision 0009](https://cyber-uni.github.io/decisions/0009-cyber-uni-home/) and the about page
  say spikyuni keeps `upx` and cyber-uni is the agent-*plugin* org; this session takes the
  opposite: `cyber-uni/upx` as a universal agentic tool (E37). An accepted record is never
  rewritten; a new record would supersede it. Not written here.

## Open questions

- **Q1.** After a host-side `npm i -g @repobuddy/upx`, is `upx` on PATH? **No in this Grok shell.**
  Other harnesses not run. Multi-Node (mise) is the reason, not sandbox.
- **Q2.** Does phase 1 `npx <target>` succeed under each default sandbox, or only after
  network approval? (Was `npx -y @repobuddy/upx`; retargeted off distributing upx.)
- **Q3.** Should cyber-agentkit *consume* upx (rewrite its remaining `npx` lines, if any) once the
  bootstrap exists, or only recommend it? Its own CLI already uses forwarders.
- **Q4.** Name collision with the unrelated `upx` executable packer on PATH: does setup need to
  detect it?
- **Q5.** Grok plugin skill typed form vs project `/upx` when both exist.
- **Q6.** `npx skills add` onto a buddy-agent-harness directory-level `.claude/skills` bridge —
  **assumed to work** (user, 2026-12-20).
- **Q7.** Runner packaging under B5. **Taken (2026-12-20):** Windows required → native
  **B5a** (Rust or C). B5b and B5d rejected. B5c parked (tsn has no Windows).
- **Q8.** npm package after going native. **Lean S0 (2026-12-20):** not required; deprecate
  or freeze `@repobuddy/upx`. S1–S3 only if an npm channel is still wanted. S4–S6 closed.
  Binary name stays `upx`. Phase 1 miss = spawn `npx`. Phase 2 = ni-like detector (stretch).
- **Q9.** cynapse, and a 0009 supersede. **Closed for this topic:** cynapse is separate
  work; the 0009 record lives on the cyber-uni site.

## Sources consulted

- Agent Skills spec — https://agentskills.io/specification
- Agent Skills client guide — https://github.com/agentskills/agentskills/blob/main/docs/client-implementation/adding-skills-support.mdx
- Agent Plugins 1.1.0 — https://github.com/agentplugins/agent-plugins-spec/blob/main/spec/1.1.0.md
- vercel-labs/skills definitions and installer — https://github.com/vercel-labs/skills
- pnpm Agent Skills — https://pnpm.io/agent-skills
- antfu/skills-npm — https://github.com/antfu/skills-npm
- Microsoft APM targets — https://microsoft.github.io/apm/reference/targets-matrix/
- `@repobuddy/upx` README, spec, and `src/{run,fs,cli}.ts` — `/home/unional/code/spikyuni/upx`
- typenoon/tsn and oxc-project/tsrs
- cyber-uni decision 0009 and about page — `upx` currently parks in spikyuni
- GitHub: `spikyuni/upx` (redirects from `repobuddy/upx`, `cyber-civitas/upx`)
- npm: `@repobuddy/upx` downloads; 404s for `@cyber-uni/upx` / `@cyberuni/upx` / `@spikyuni/upx`;
  unscoped `upx` 1.0.6
- @antfu/ni `nlx` — https://github.com/antfu-collective/ni
- universal-plugin CLI forwarder / ADR-0022
- Grok Build skills docs — `~/.grok/docs/user-guide/08-skills.md`
- Local `.research/{package-manager-skills,skill-resolution,harness-detection,plugin-dependencies-and-overrides}`
- Harness PATH/sandbox docs and issue threads (see evidence E-PATH-*)
