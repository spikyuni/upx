# Changes

## 2026-12-20

- Changed: first draft of the topic (Draft mode, temp workspace).
- Why: user asked how to make `upx` available across harnesses and install paths, and whether a
  standalone `/upx` skill is simpler than `npx cyber-agentkit@latest setup-upx`.
- Material conclusion change: yes (initial verdict).
- Trigger: research-workbench deep-research invocation; specs, installer registries, upx contract,
  and harness PATH/sandbox survey.

## 2026-12-20 (Q1 + curl)

- Changed: Q1 probed in this Grok shell and failed (`npm i -g` prefix not on PATH; eight Node
  versions). Q6 assumed. Added B5: curl self-contained CLI to `~/.local/bin` with `upx update`,
  matching claude/herdr/grok.
- Why: user asked to probe Q1, doubted it would work, and named curl/self-update as the
  alternative; multi-Node is the extra complexity.
- Material conclusion change: yes — B1 rejected as PATH strategy; B5 preferred; Q1 answered no
  here.
- Trigger: this-session PATH/`npm prefix -g`/`mise ls`; E31–E33.

## 2026-12-20 (bridge)

- Changed: Claude Code `.agents/skills` gap is not remaining design work when `/upx` is installed
  with `npx skills add`, and in buddy-agent-harness repos `.claude/skills` already symlinks to
  `.agents/skills`.
- Why: user correction; verified in this checkout (`.claude/skills → ../.agents/skills`) and in
  buddy-agent-harness init/doctor docs.
- Material conclusion change: yes for discovery (O1 + `npx skills add` covers Claude Code); no for
  invocation (PATH bootstrap still required).
- Trigger: user note on buddy-agent-harness; E30.

## 2026-12-20 (native vs shell + cyber-uni/upx)

- Changed: split B5 into installer (shell) vs runner (native or Node, not POSIX sh if
  Windows stays). Mapped the user's "tsrs" to tsn (TS→native) vs tsrs (Oxc checker).
  Took the product direction to move `spikyuni/upx` (redirects from `repobuddy/upx`) to
  `cyber-uni/upx` and treat cyber-uni as universal agentic tools, against 0009.
- Why: user asked to pick native or shell from the feature list, and to move the repo
  into cyber-uni as the org for those tools.
- Material conclusion change: yes — B5d rejected if Windows stays; org home taken;
  npm scope and B5a/b/c still open (Q7, Q8, Q9).
- Trigger: user note; E34–E37.

## 2026-12-20 (save to upx, Q7 native, Q8 expand)

- Changed: renamed the topic to work that lives in this upx repository, not
  cyber-agentkit. Q7 taken as B5a (Windows required → native Rust/C). Q9 closed (cynapse
  separate; 0009 is org-site work). Q8 expanded with S1–S6 and a lean of S3 vs S1 (E40).
- Why: user confirmed isolation, Windows+native, dropped cynapse, asked to expand Q8, and
  to save here under an adjusted name (`across-harnesses`).
- Material conclusion change: yes — B5a taken; npm-scope options written; topic home is
  this repo.
- Trigger: user 2026-12-20; E40.

## 2026-12-20 (S0, phase 1 npx, phase 2 ni)

- Changed: npm package of upx is not required once the runner is native (Q8 lean **S0**).
  Split two `npx` roles (E42). Phase 1 miss = spawn `npx` (taken). Phase 2 = `@antfu/ni`
  `nlx`-shaped detector (stretch, E41). Dropped B4 as a bootstrap. Skill install from
  GitHub, not npm.
- Why: user asked whether npm is needed when going native, and named P1 reuse-npx / P2
  detect-and-pick like ni.
- Material conclusion change: yes — S0 lean; B4 dropped; P1/P2 written.
- Trigger: user 2026-12-20; E41, E42.
