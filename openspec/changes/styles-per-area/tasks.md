# Tasks

Behaviour-neutral refactor. Record the baseline first: `bun test` count, `bun run build`, `sha256sum dist/build/sidebar.css dist/build/panel.css dist/build/prehook.js`. Every group ends with `bun test` and `bun run lint` green. E2E headless only; never `HEADED`; never ports 4180/4181.

Starts after round 19; independent of round 20 items 1-4. Built last in round 20.

## 1. Tests first (D3, D4)

- [x] 1.1 `readSharedStyles()` in `tests/helpers.ts`; `filter-field`, `sidebar-app` and `tokens` specs read through it (same assertions); `tokens.spec.ts` font-size check reads every `.css` under `src` except `tokens.css`. Green before the move (no `@import` yet: the helper returns the file).
- [x] 1.2 New `tests/styles.spec.ts` (D4). Fails until D1 (no `styles/` folder).

## 2. Move (D1, D2)

- [x] 2.1 Rebuild the section table from the section comments at the current HEAD; move each run verbatim into `src/sidebar/styles/`; `sidebar-app.css` keeps its header comment and the ordered `@import`s. One commit; the table in its body.
- [x] 2.2 No `.css` added next to a shared component's `.html`.

## 3. Proof (D5)

- [x] 3.1 `bun run build`; `sha256sum` of `sidebar.css`, `panel.css` and `prehook.js` equal to the baseline (or the D5 rule-by-rule comparison in the commit body).
- [x] 3.2 `bun test`: the baseline count plus the `styles.spec.ts` tests.
- [x] 3.3 Full Playwright suite, headless, green; `e2e/docs/screenshots.spec.ts`: no image differs except by timestamp or bundle-hash noise (reverted); the UX designer looks at the Internals and Settings screenshots on both surfaces.
- [x] 3.4 `wc -l src/sidebar/styles/*.css`: no file over 400 lines (else the count in the commit body).

## 4. Docs (D6)

- [x] 4.1 `CLAUDE.md` styling line and Key Files; `docs/team/design-constraints.md` "Tokens only" line.
- [x] 4.2 Sync `openspec/specs/ui-theme` from this change.
- [x] 4.3 Senior Engineer review: verbatim move (`git diff --color-moved`), order kept, no paired stylesheet for a shared component.
