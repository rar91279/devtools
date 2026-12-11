# Tasks

TDD: the failing e2e first. E2E headless, never `HEADED`, never ports 4180/4181. No product code; `bun run lint` (zero warnings) at the end. Rebuild a changed fixture before e2e.

## 1. Baseline

- [x] 1.1 Failing e2e: with the preference of D1, log `$au0` for `user-card` on the v2 fixture and expect the rendered header `UserCard <user-card>` in the Console drawer; record whether it fails because of the key or because of reading (Chrome version in `design.md`).

## 2. E2E

- [x] 2.1 Turn the setting on (D1); record the key that works.
- [x] 2.2 Header and expanded body on both fixtures (D3); v1 three times.
- [x] 2.3 v2: a plain object logged next to it renders as Chrome's own.
- [x] 2.4 (not needed: 2.1 worked) If 2.1 fails: record how in `design.md`, keep the page-side check, and close the item (D5).

## 3. Docs and close

- [x] 3.1 Screenshot in `e2e/docs/screenshots.spec.ts` (D4); the guide's Console references and Antora `console.adoc` reference it.
- [x] 3.2 `openspec validate console-formatter-rendered --strict`.
- [ ] 3.3 Senior Engineer code-quality review; fix should-fix findings.
- [x] 3.4 `bun run build` so `dist/` is current.
