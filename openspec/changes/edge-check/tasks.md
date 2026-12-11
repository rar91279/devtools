# Tasks

TDD: the failing launch check first. E2E headless, never `HEADED`, never ports 4180/4181. No product code; `bun run lint` (zero warnings) at the end.

## 1. Baseline

- [x] 1.1 Failing check: with `EDGE=1`, launch Edge through `launchWithDevTools({ channel: 'msedge' })` (D1) and expect the extension's service worker target; record whether `--load-extension` or `Extensions.loadUnpacked` works, or neither, in `design.md`.

## 2. Spec

- [x] 2.1 `edge-devtools.spec.ts` (D2) on both fixtures, opt-in `EDGE=1`; v1 once.
- [x] 2.2 (not needed: 1.1 found a path) If 1.1 found no path: the fallback (D4); remove the delta spec and say so in the proposal.

## 3. Docs and close

- [x] 3.1 Install sentence in `docs/user-guide.md` and Antora `index.adoc` (D3), same commit as 2.1; record the outcome on `backlog.md` #114.
- [x] 3.2 `openspec validate edge-check --strict`.
- [ ] 3.3 Senior Engineer code-quality review; fix should-fix findings.
- [x] 3.4 `bun run build` so `dist/` is current.
