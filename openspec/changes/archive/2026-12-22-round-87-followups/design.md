## Context

HEAD `c494507b`. Built sizes: `build/hook.js` 259,648 of 260,000 (352 left), `hook-plugins.js` 16,707 of 20,000, pre-hook 3,714 of 4,096.

Checked at HEAD:
- `router-tab.ts:597-619` `refresh()`: returns early when the tab is hidden, and returns before writing anything when `read !== this.snapshotRead` (a newer read overtook it). `refreshRoutes()` (`:621-624`) awaits it and announces "Routes reloaded" whenever `this.error` is empty, so an overtaken or skipped read still announces, and `this.error` may be the newer read's state, not this one's. `tests/router-tab.spec.ts:640-653` covers only the plain case.
- `message-log.ts:152-166` `placeOf`: on a cached list, `if (own && !fill()) own = null;` fills once, and `const place = fill();` fills again even when the first fill found the place. Every place is already in `places` after the first fill, so the second walk only costs time.
- `package.json:45-48` use `bunx`; `:49` `e2e:soak` uses `bun x`. `.github/workflows/e2e-tests.yml:38` and `:47` use `bunx`. `tests/devex.spec.ts` reads the scripts (the "Headed scripts show the browser" check).
- `openspec/specs/timeline-recording/spec.md:643` "Page load caught live" says "still loading or less than 10 s old"; `timeline.ts:151` `pageStillLoading` also requires `ms < 6e4` since c494507b. No guide or Antora page (other than the user's `timeline.adoc`) names the 10 s or 60 s window (`grep -rnE "10 ?s|10 seconds" docs/user-guide.md docs/antora/modules/ROOT/pages`: only Messaging's unrelated "up to 10 seconds").

## Verify first

1. P3: write the failing unit test first: two Refresh routes clicks where the first read answers after the second (deferred `getRouterSnapshot`), and a hidden tab. Expect one "Routes reloaded", after the used answer, and none for the overtaken or skipped read.
2. P4: run the message-log unit tests before and after; note `hook.js` before and after (`bun run build`).
3. Scripts: confirm `bun x playwright --version` runs here, and that no doc or spec tells the reader to type `bunx` (`grep -rn bunx` outside `node_modules` and `openspec/changes/archive`).
4. Spec words: re-grep `e2e/`, `docs/` and `openspec/specs` for "10 s old" after the delta.

## Decisions

**D1 Router.** `refresh()` returns `Promise<boolean>`: true only when its answer was applied (snapshot or error written by this read). `refreshRoutes()` announces "Routes reloaded" when that is true and `this.error` is empty. The other callers keep `void this.refresh()`; no other behaviour changes.

**D2 placeOf.** `const place = (own && fill()) || ((own = null), fill());` or the same in two plain lines: fill from the cached list; only on a miss, drop the cache and fill once more. The miss set and the "late container" requirement stay as they are. `hook.js` must not grow; the commit body gives the bytes.

**D3 Scripts.** Replace `bunx` with `bun x` in the four `test:e2e*` scripts and in the two workflow steps. `tests/devex.spec.ts` gains one check: no script calls `bunx`. No dependency or other script changes; `e2e/fixtures/aurelia-app/package.json` is not touched.

**D4 Spec words.** A new `timeline-recording` requirement "Page load window ends after a minute" caps "Page load caught live" (whose text stays, as it is at the 500-character limit), with a unit scenario for a page still loading after 60 s. `tests/hook-timeline.spec.ts` already covers the 60 s case from c494507b; check that it matches the scenario and name it after the scenario if not.

## Copy

None visible. The announcement text stays "Routes reloaded".

## Risks

- A caller that awaited `refresh()` for its side effects only: the return value is new, the side effects are the same.
- CI: `bun x` is the documented Bun form and is already used by `e2e:soak`; the CI run after the user's next push shows it.

## Verify results

1. P3: the two new unit tests (overtaken read, hidden tab) failed before the fix and pass after (`tests/router-tab.spec.ts` 97 pass).
2. P4: `tests/hook-message-log.spec.ts` 45 pass before and after; `build/hook.js` 259,648 to 259,641 bytes.
3. Scripts: `bun x playwright --version` prints 1.62.1 here. No doc or main spec tells the reader to type `bunx`; it is named only in this change, the roadmap and the backlog.
4. Spec words: "10 s old" is left only in "Page load caught live" (kept, at the length limit) and the new requirement that caps it; `e2e/`, the guide and the Antora pages (other than the user's `timeline.adoc`) name no window.

The deltas are already synced into `openspec/specs` (round 88 item 0), so archive this change with `--skip-specs`.
