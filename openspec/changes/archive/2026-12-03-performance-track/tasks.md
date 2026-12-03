# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>`.

## 1. Contract and emitter (hook)

- [x] 1.1 Add `PerformanceTrackConfig` and the optional `AureliaHooks.configurePerformanceTrack` to `src/shared/types.ts`, and add the `performance-track` row to the §4.1 table in `docs/team/architecture.md`. Verify with `bun run lint` (type check).
- [x] 1.2 Write `tests/hook-performance-track.spec.ts` against an injected `perf` spy:
  - `span` calls `measure` with numeric `start`/`end`, then `detail.devtools` with `dataType: 'track-entry'`, `trackGroup: 'Aurelia'`, track, colour, tooltip and `[key, value]` properties.
  - `clearMeasures(name)` is called right after `measure`.
  - A throwing `measure` is swallowed.
  - The label builders work: a `click → increment()` label is cut to 60 characters, `counter activate`, `/about`, `/users/fail ✕`, the action type, and the channel or class name.

  Then implement `src/hook/performance-track.ts` until the spec passes.

## 2. Timeline gating and the tracks (hook)

- [x] 2.1 Extend `tests/hook-timeline.spec.ts` with failing tests for these cases, then split the Timeline flags into recording flags and the combined patch gate in `src/hook/timeline.ts`, and add `configurePerformanceTrack` (spec: Hook contract, Flag-only cost, Independence):
  - With both off, 1,000 calls per wrapper never call `measure`.
  - With the track on and recording off, there is a measure but no row.
  - With recording on and the track off, there is a row but no measure.
  - `configurePerformanceTrack()` returns `{ enabled, version }`.
  - A flag set before any app exists is applied on `onTreeChanged`.
- [x] 2.2 Events track: write failing tests for these cases, then emit spans in the `handleEvent` wrapper with a `finally`:
  - A click on a fake `ListenerBinding` and on a `click.dispatch`-shaped binding gives a `click → increment()` entry with target, handler and component properties.
  - A throwing handler still gets its entry and rethrows.
- [x] 2.3 Components track: write failing tests for these cases, then emit spans from `lifecycleWrapper`:
  - `counter activate`/`deactivate` entries have the `primary-dark`/`primary-light` colours.
  - A child span nests inside the parent span when the parent's promise settles later.
  - Synthetic and custom-attribute controllers get no entries.
  - Properties carry component, hook, id and parent.
- [x] 2.4 Router and Messages tracks: write failing tests for these cases, then emit spans from `recordPublish`:
  - `navigation-start`/`-end` with the same id give a `/about` entry coloured `secondary`.
  - `-error`/`-cancel` give `… ✕` coloured `error`.
  - A missing end message does not leak beyond 20 pending entries.
  - A `counter:changed` publish gives a zero-width Messages entry with subscriber count and no payload value (spec: No values in entries).
- [x] 2.5 Aurelia 1: write a failing test that a v1-only page with the track on emits a zero-width Router entry for `pushState('/about')` and no other track, then emit from `patchHistory`'s `record`.
- [x] 2.6 Store track: in `tests/hook-store.spec.ts`, write failing tests for these cases, then wrap the instance `dispatch` in `attach` in `src/hook/store.ts` and pass the `track` dep from `src/hook/install.ts`:
  - A sync and an async (`Promise`) `dispatch` each give an `increment` entry coloured `tertiary`, ending on return or settle.
  - Properties hold the store name and action type, with no state.
  - With the flag off, there is no `measure` call.
- [x] 2.7 Expose `configurePerformanceTrack` on the hook in `src/hook/install.ts` and verify with a `tests/hook-attach.spec.ts` (or nearest) assertion that the method exists and round-trips the flag.

## 3. Settings UI (both surfaces)

- [x] 3.1 Add `PREF_PERFORMANCE_TRACK` to `src/sidebar/preferences.ts` with default `false`, and extend `tests/preferences.spec.ts` (an invalid value falls back to off).
- [x] 3.2 Add `configurePerformanceTrack` to `src/sidebar/sidebar-debug-host.ts`. Verify in `tests/sidebar-debug-host.spec.ts` that it evaluates `configurePerformanceTrack` with the config, and that a missing hook yields `{ error: 'DevTools hook not available' }`.
- [x] 3.3 Write failing `tests/settings-popover.spec.ts` cases for the new row, then implement it in `settings-popover.ts|html` with getters `performanceTrackHelp`/`hasPerformanceTrackError`, reusing the `.setting-hint` rule in `src/sidebar/sidebar-app.css` (add it if update-highlighting has not yet):
  - Order: after "Flash components on update" (after "Highlight on hover" until that row exists), before Theme.
  - Unchecked by default.
  - `aria-describedby` help contains "Show custom tracks".
  - Unsupported: `aria-disabled="true"`, focusable, click ignored, described by "Needs Chrome 128 or later."
  - Aurelia 1 note.
  - Error line has `role=alert` and replaces the help line.
  - `close()` calls `onClose`.
- [x] 3.4 Write failing tests for `chromeMajorVersion`, then implement it in `src/sidebar/devtools-shell.ts`: brands, then the UA token, then `null`; 127 is unsupported and `null` is supported.
- [x] 3.5 Write failing tests in `tests/panel-app.spec.ts` and `tests/sidebar-app.spec.ts` with a fake debug host, then implement `applySetting('performanceTrack')`, restore, `syncSetting` and the error clearing on close in `devtools-shell.ts`:
  - Toggle on sends `{ enabled: true }`, writes the pref and announces "Aurelia performance track on".
  - When the hook rejects, the checkbox reverts, the alert text is "Could not reach the page: …", and the pref is not written.
  - The error clears when the popover closes.
  - A `storage` event checks the box in the other surface without sending.
  - No shortcut in `onShortcut` toggles the setting.
- [x] 3.6 Write failing `devtools.ts` tests for these cases, then add the `au-devtools.performanceTrack` → `configurePerformanceTrack({ enabled })` row to the pref-to-hook table from update-highlighting D5 (create the table as D5 describes if it does not exist yet):
  - With the pref on, each hook (re)install, including after `onNavigated`, evaluates `configurePerformanceTrack({ enabled: true })` exactly once, with no panel or sidebar open.
  - A `storage` event for the key evaluates the call with the new value.
  - A failing evaluation is ignored and leaves the pref unchanged.
  - The shell never sends on restore, `syncSetting` or detection.
- [x] 3.7 Write a failing hook test that the `devtools-closed` message (update-highlighting D6 listener in `src/hook/install.ts`) leaves `configurePerformanceTrack()` returning `enabled: false` and that a following click emits no `measure`, then extend the listener (create it as D6 describes if it does not exist yet).

## 4. End-to-end

- [x] 4.1 Create `e2e/tests/performance-track.spec.ts` (page evaluation and panel bridge, production fixture build like `timeline.spec.ts`). Before each act, install a page `PerformanceObserver({ type: 'measure' })` that collects into `window.__auPerf`. Cover these cases and verify the spec passes:
  - Setting visible and off by default in `panel.html` and `sidebar.html`.
  - Toggling the checkbox in the panel enables the hook.
  - Counter "+" gives `click → increment()` (track Events, trackGroup Aurelia) and a zero-width `counter:changed` on Messages.
  - Navigating home to `/about` gives Router `/about` (`secondary`), plus `about-page activate` and `home-page deactivate` on Components.
  - The failing route gives `… ✕` coloured `error`.
  - "Store increment" gives a Store `increment` entry with no state in its properties.
  - After 50 clicks, `getEntriesByType('measure')` has no Aurelia entries.
  - With the setting off, the observer sees no Aurelia entry.
- [x] 4.2 Create `e2e/tests/performance-track-devtools.spec.ts` on the real-DevTools CDP path (copy the `launchWithDevTools`/`showAureliaPanel` pattern from `store-devtools.spec.ts`), then verify it passes:
  - Turn the setting on in the real panel.
  - Reload the inspected page.
  - Install the observer and wait for detection.
  - Click "+" and assert the Events entry.
  - Also assert the known limit: no `app activate` entry from before the hook was evaluated.
  - Close the DevTools frontend target and assert that `configurePerformanceTrack()` evaluated in the page returns `enabled: false` and a further click gives no Aurelia entry.

## 5. Docs and manual check

- [x] 5.1 Document the setting in `docs/user-guide.md`: what it does, the "Show custom tracks" step, Chrome 128+, the Aurelia 1 limit and the "Reload and record" gap. Verify the text matches the UX spec wording.
- [x] 5.2 Add the manual check to the change's manual checklist (the architecture known gap): in Chrome, enable "Show custom tracks", record a counter click and a route change, then confirm the Aurelia group with its five tracks, nesting, the palette colours (`primary-dark`, `tertiary-light`, `error` and the rest) and the Summary-pane properties. Record the Chrome version and any colour that fell back to the default.
- [x] 5.3 Integration check: `bun test`, `bun run lint` (zero warnings), `bun run build`, and both e2e specs pass together.

## Workflow follow-up

- Moved to `docs/team/backlog.md` under `performance-track`: the manual checks in real Chrome, the prehook decision on early activation, the settings row order that depends on update-highlighting, and the missing Aurelia 1 e2e fixture.
