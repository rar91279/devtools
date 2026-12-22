## Context

HEAD `55451711`. Built sizes: `build/hook.js` 259,291 of 260,000 (709 left), `hook-plugins.js` 16,707 of 20,000, pre-hook 3,714 of 4,096.

Checked at HEAD:
- `split-pane.ts`: `width` and `height` come from the ResizeObserver `contentRect`. `onKeydown` computes `startSize + step` and `setStart` divides by `this.size`, both from the last observer callback. Round 86 QA measured `aria-valuenow` 11 with `--split-start` 60 px, so `size` was about 559 px while the rendered box was 603 px. The first step stored 76 / 559, which rendered as 82 px once the observer reported 603 px.
- `timeline.ts:95` `navigationTitle` and `:369` `recordPublish`: a live `au:router:*` event sets `pageLoadPushed = true` and pushes a "Navigated to" row. `pushPageLoad` (`:588`) only runs when `deps.pageLoad()` exists. The pre-hook sets `hook.pageLoad` in `detected` (`prehook.ts:93`), which runs after the router's first navigation. So a hook that is installed before the app starts (DevTools open during a slow load, or Reload and record) sees the first navigation live, and `pageLoad` does not exist yet.
- `install.ts:460` sends the Router History page-load event from `pre.pageLoad`, so Router History says "Page loaded" in the same run.
- `services-tab.ts:667` `poll` wraps `refresh()` or `loadRegistrations()` in `withinTimeout`; the wrapped promise keeps running and writes `containers`, `registrations` and the selection when it answers.
- `message-log.ts:157` `for (let fresh = !own; !places.has(ea); fresh = !(own = null))`.
- `inspector-view.ts:234` `kindTagged` runs `delete computed.observe` and `Object.assign(computed.row, …)` on its input; `:825` and `:837` pass hook answers.

## Verify first

1. D2: in a unit test with a stubbed `getBoundingClientRect` (603) and a stale `resize(…, 559)`, show the first ArrowDown storing a ratio that renders 22 px further. Then check which box the CSS ratio is applied to (the host's content box or its border box; `--split-start` is px), and use that same box for the measurement in `onKeydown` and in `onPointerMove` (which already uses `getBoundingClientRect`).
2. D3: confirm, with the unit timeline harness, on Aurelia 2 (`au:router:navigation-end`) and Aurelia 1 (`router:navigation:complete` through `v1.recordNavigation`), what the hook knows at the first live navigation: `deps.pageLoad()` is undefined, and the pre-hook's detection state is not `detected` yet. Pick the smallest signal that tells "the app has not started" in both versions (`__AURELIA_DEVTOOLS_DETECTION_STATE__ !== 'detected'` or `!deps.pageLoad()`). An in-app navigation after start must keep "Navigated to".
3. D3: read `reload-and-record-devtools.spec.ts` and the "Reload and record injection" scenario. They expect "Navigated to /users/2" and no page load row on Aurelia 2, and "Page loaded at /" on Aurelia 1. With this change both read "Page loaded at …" (ASK USER 1, default: yes, the same words as Router History).
4. Ponytail 3: list every `await` in `refresh()` and `loadRegistrations()` that writes view-model state after it, and check whether a late answer explains services-first-visit Aurelia 1 scenario c (selected `root:0` after the right container was shown). Note the result for item `slow-runner-flakes`.
5. Bytes: `bun run build`, note hook.js before and after each hook commit (`HOOK_SIZES=1` for the module sizes).

## Verify results (developer, 2026-12-22)

1. D2: reproduced in `tests/split-pane.spec.ts` (stale `resize(360, 559)`, host box 603): the first ArrowDown rendered 82 px instead of 76. `split-pane` has no padding or border, so its content box and its border box are the same; `measure()` reads `getBoundingClientRect()` (the box `onPointerMove` already used) and writes width and height before a key step and a drag move. It skips a zero-width box (detached host, happy-dom), so the observer size stays.
2. D3: at the first live navigation the pre-hook exists and `pre.pageLoad` is still missing on Aurelia 2 (`detected` runs on `au-started`, after the router's first navigation). The signal is a new timeline dep `loading: () => !!pre && !pre.pageLoad`: without a pre-hook (a tab loaded before the extension) it is false, so an in-app navigation of a late hook is never taken for the page load. Aurelia 1 detects on `aurelia-composed`, which usually comes before the first `router:navigation:complete`; there the old path stays (Page loaded from the pre-hook, then "Navigated to"), and when the navigation is first it becomes the page load row the same way. A cancelled or failed navigation before the page load keeps its own row and does not end the wait. Review follow-up: `pre.pageLoad` is set only on `au-started` or `aurelia-composed`, so an app that starts without them (enhance, an app found by the DOM scan) would keep `loading` true and the first navigation minutes later would read "Page loaded at". `pageStillLoading` (timeline.ts) also requires `document.readyState` not `complete` or less than 10 s since navigation start. Limit: a page load whose router finishes more than 10 s after start and after the load event is titled "Navigated to" again, as before round 86. hook.js 259,506 -> 259,586 (+80).
3. ASK USER 1 taken with its default (yes): Reload and record on `/users/2` now reads "Page loaded at /users/2"; `reload-and-record-devtools.spec.ts` (both v2 tests) updated, v1 unchanged. No e2e or e2e/docs file expected the old live title otherwise; router-devtools:185 already expected the page load title.
4. Ponytail 3: `loadContainers` (containers, selection through `reconcileContainer`), `loadRegistrations` (registrations, selection, state) and `loadState` (state rows) write after their await; each now takes a read number. A late `listContainers` answer from before a "Show container" can explain services-first-visit Aurelia 1 scenario c (selected `root:0`): an older list without the shown container makes `reconcileContainer` fall back to the root. Not proven; note for `slow-runner-flakes`.
5. Bytes: hook.js 259,291 at HEAD; F4 259,287 (-4); F2 259,506 (+219, over the planned 80: the start-row skip, the `loading` dep and the title branch; `pushPageLoad` was folded onto `pageLoadNavigation` to win back 66). 494 bytes left under the 260,000 bar. hook-plugins.js 16,707, prehook 3,714 unchanged.

## Decisions

**F1 (D2)** `onKeydown` measures the host once (`measure()`: the box chosen in Verify 1, written to `width` and `height`), then computes the start from that size and stores `clamp(start + step) / size`. The ResizeObserver path stays. No new state.

**F2 (D3)** In `recordPublish` (Aurelia 2) and the Aurelia 1 navigation path: when `pageLoadPushed` is false and the app has not started (Verify 2), a `navigation-end` row is titled `Page loaded at <from> → <path>` or `Page loaded at <path>`, its `detail.trigger` is `page load`, and it keeps the routed component and duration. The `navigation-start` row of that same navigation is not pushed (one row per page load, as the existing "one row per navigation" rule). `pushPageLoad` stays for a hook installed after start. The title text is built by one helper shared with `pushPageLoad`. At most +80 hook bytes; if it does not fit, ASK USER with the default defer.

**F3 (ponytail 3)** `poll`, `refresh` and `loadRegistrations` take a read number (`++this.readSeq`). After each `await`, an answer whose number is not the latest is dropped before it writes state. Panel-side, 0 hook bytes.

**F4 (ponytail 4)** `placeOf`:
```ts
if (!fill() && own !== null) { own = null; fill(); }
```
or an equal plain form: fill from the cached list; on a miss with a cached list, drop the cache and fill once more. The built hook.js must not grow.

**F5 (ponytail 5)** `kindTagged` returns `{ ...computed, observe, row: computed.row && { ...computed.row, tag, observe } }` without `observe: 'none'`. The callers already replace the row in the array.

## Risks

- F2 touches the row a recording from startup shows. The "Recording from startup" scenario changes from "no page load row" to "the first navigation row is the page load row". `timeline-tab-ui` "No duplicate rows" still holds: one page load row.
- F1 reads layout in a key handler, once per key press. That is cheap and not in a hot path.

## Not done

- A pre-hook change. The pre-hook has 382 bytes left, and F2 needs none.
