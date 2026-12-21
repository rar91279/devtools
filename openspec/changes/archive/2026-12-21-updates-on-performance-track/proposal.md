## Why

Round 79 items G1 and G11 of `docs/team/parity-research-2026-12-21.md` (user, 2026-12-21: "Close remaining gaps to competitors").

- G1: React's Components track shows the changed props on each render entry, so a developer who profiles in Chrome's Performance panel sees why something updated without switching to another panel. Our Aurelia track has no updates at all: entries carry component, hook, id, cause and parent only (`src/hook/timeline.ts` `spanLifecycle`, `src/hook/profiler.ts` `mirrorHook`), and `TrackName` has no Updates track.
- G11: Vue's render flash and React Scan show how long a render took. Our Track updates outline shows the name and `×N` only (`src/hook/updates.ts` `drawBox`).

Both live in the update highlighter, which already holds each write's old and new value (`hold`, `valuesOf`, previews of at most 60 characters) and, while the Profiler records, already times each binding write (`wrapUpdateTarget` calls `profiling.begin()` / `update()`).

## What Changes

- G1: while "Show Aurelia in the Performance panel" and Track updates are both on, every outline frame adds one zero-width entry per updated component to a new **Updates** track in the Aurelia group: name `<component> ×N`, properties `component`, `id`, `cause` (when the Timeline records) and up to 10 writes as `<expression> → <target>`: `old → new`, newest last. Values whose expression or target names a Hide values key show `[hidden]`. Aurelia 1 and 2.
- G11: while the Profiler records, the outline label adds the time this component's binding writes took in that frame: `user-card ×3 · 0.4 ms`. It measures the DOM writes (`updateTarget` calls) only, not change handlers, layout or paint; the docs say so. Without a Profiler recording the label is unchanged.
- UX noise check (UX expert, 2026-12-21): no new control, setting or always-visible text. The Updates track appears only when both switches are on; the outline time appears only while the Profiler records and only on outlines that already have a label (40×20 px and up).

## Capabilities

### New Capabilities
(none)

### Modified Capabilities
- `performance-track`: an Updates track; masked value previews in its entries only.
- `component-update-highlighting`: write time on outlines while the Profiler records.

## Impact

`src/hook/updates.ts`, `src/hook/performance-track.ts` (`TrackName`), `src/hook/install.ts` (deps: track, the Hide values pattern), `src/hook/agent-tools.ts` (share the pattern if that is the smallest way); unit `tests/updates.spec.ts` (or the existing update highlighter spec), `tests/performance-track.spec.ts`; e2e (written, QA runs) the performance-track and update-highlighting specs on both fixtures; docs `docs/user-guide.md` (Show Aurelia in the Performance panel, Track updates), `docs/antora/modules/ROOT/pages/profiler.adoc` and `components.adoc` where Track updates is described, `openspec/specs/performance-track`. `build/hook.js` about +700 (prototype on HEAD, reverted: 253,792 to 254,432 without masking and the cap). No dependency, permission or manifest change.
