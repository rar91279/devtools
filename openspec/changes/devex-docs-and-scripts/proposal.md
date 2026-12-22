## Why

The DevEx review of round 86 (D-6 to D-12, D-14 to D-17, D-19) and UX U14 found scripts that do not do what their names say, undocumented switches, stale agent guides, a build that hides its byte headroom, and agent and user docs that mislead:
- `test:e2e:headed` and `test:e2e:debug` never show a browser.
- `e2e:soak` passes a file path, which finds no tests on Windows.
- About 30 measure switches exist only in the roadmap.
- `vite build` prints nothing under a bar and skips the bar in watch mode, while hook.js has 855 bytes left.
- AGENTS.md and design-constraints.md contradict CLAUDE.md and the user's decisions (a theme override).
- The guide's agent set-up mixes Chrome and MCP flags and misses Chrome 136's `--user-data-dir` rule.
- The agent recording tools answer a wrong action with a status, silently.

## What Changes

- Scripts:
  - `test:e2e:headed` and `test:e2e:debug` set `HEADED=1`.
  - `e2e:soak` uses the name filter `soak`.
  - `reload` is documented as macOS plus the Extensions Reloader extension.
  - The unit workflow drops its coverage upload.
  - `tests/hook-tree-bench.spec.ts` and `tests/tree-view-bench.spec.ts` run only with `BENCH=1`.
- Build: every production build prints "hook.js <size> / 260,000 bytes (<n> left)" for the three bars. A watch build warns over a bar instead of staying silent.
- Docs:
  - `e2e/README.md` with one table of the opt-in switches (what each measures, its bar, how long it takes), the fixture ports and `HEADED`.
  - A README "Contributing" section of about 10 lines that points at CLAUDE.md and that file.
  - AGENTS.md becomes a short pointer to CLAUDE.md.
  - design-constraints.md drops the theme override, says the extension follows the DevTools theme, and reconciles line 24 with line 141.
- User guide:
  - The agent set-up is split into a Chrome part (`--remote-debugging-port=9222 --user-data-dir=<folder>`, with the extension loaded there; Chrome 136+) and an MCP part (`--browserUrl`, `--categoryExperimentalThirdParty`), plus one MCP config snippet.
  - Troubleshooting says what detection needs, for the "Production build?" case.
- Agent tools (hook, at most +60 bytes):
  - The descriptions name `status`.
  - An unknown action answers `{ error: 'action must be start, stop or status' }`.
  - The element error says "element is in an iframe or not an element; use an element of the top page".

## Capabilities

### Modified Capabilities
- `e2e-test-servers`: headed scripts and documented switches.
- `release-packaging`: the build prints byte headroom.
- `agent-tools`: recording tool actions and errors.
- `user-docs`: agent set-up flags and detection troubleshooting.

## Impact

Files:
- `package.json` (scripts only; no dependency)
- `vite.config.mjs`
- `.github/workflows/unit-tests.yml`
- `e2e/README.md` (new)
- `README.md`, `AGENTS.md`
- `docs/team/design-constraints.md`
- `docs/user-guide.md`, Antora `agent-tools.adoc` and troubleshooting
- `src/hook/agent-tools.ts`
- the two bench specs

Hook at most +60 bytes. Does not touch CLAUDE.md (the user's file), the orchestrator context, or `.gitattributes` (ASK USER 2).
