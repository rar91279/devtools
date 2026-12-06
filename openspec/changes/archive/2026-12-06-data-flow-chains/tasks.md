# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build`, rebuilt fixtures (`dist` and `dist-prod` for v2, `build` for v1) and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Modes

- [x] 1.1 Hook unit: mode names from the enum values (v2 1/2/4/6, v1 0/1/2/3); `fromView` (4) no longer shows as twoWay; v1 `to-view`/`two-way` strings replaced. Note: aurelia-binding numbers twoWay 2 and fromView 3 (the plan had them swapped); found by the real-DevTools v1 check.
- [x] 1.2 `inspector-view` unit: Template mode column words and titles, "event" for listeners; Bindables mode badge (in `property-list`, from the new `Property.bindingMode`). Template rows carry `toComponent` so the title says "component" or "element".

## 2. Hook data flow

- [x] 2.1 Unit (fakes): `getDataFlow` errors, empty, ordering; `from` up to 8 hops, then `more` (a count, so the UI can say "and <n> more", instead of `cut: true`); literal and expression sources stop.
- [x] 2.2 Unit: `reacts` order and labels; `to` with child listeners and DOM targets. Hops carry listener labels instead of a count, because Goes to shows "reacts: <names>".
- [x] 2.3 Unit (v1 fakes): modes, from (child `boundProperties`), to, callbacks, `@computedFrom` getters (also the parsed form aurelia-binding swaps in once observed); `v1Note`.
- [x] 2.4 `getReactivity` and its types deleted; budget check in `e2e/tests/reactivity.spec.ts` (every fixture component under 50 ms). New `getMemberSource` for Open in Sources on callbacks, watchers and getters.

## 3. Section UI

- [x] 3.1 `inspector-view` unit: rows, summaries, groups and copy of design exactly; expansion rules; states. Change: "Reacts here" and "Goes to" always show (with "none"), as the spec scenario for `note` requires; only "Comes from" is left out for a non-bindable without hops. "not bound (default value or a plain attribute)": Aurelia 2 compiles a plain attribute to a property instruction, so no binding exists to show.
- [x] 3.2 Unit: hop buttons select component and focus the property row, announce; callback/getter buttons call Open in Sources. In the Elements pane a hop opens the panel at the component (the row focus applies in the panel only).
- [x] 3.3 Delete `reactivity-graph-view` (both `main.ts` registrations), `reactivity-graph.ts`, the switch and its setting; narrow CSS (D8).

## 4. Fixtures, e2e, docs, build

- [x] 4.1 Fixtures: v2 and v1 `counter` chain and `counter-badge` (design "Fixtures"). `counter-badge` also hands `parity` back with `from-view`, which gives the Template section a real fromView row; the listeners have no side effects so other e2e stay stable.
- [x] 4.2 E2E real DevTools v2: chain groups of `counter` `value`; "app · counter" selects `app`; Template shows `fromView` (panel spec). v1: `twoWay`, Comes from, note. `reactivity*.spec.ts` rewritten.
- [x] 4.3 Sync `openspec/specs/reactivity-section`, `reactivity-inspection` (with MODIFIED deltas for the two kept requirements that named `getReactivity`), `component-inspector`; user guide Reactivity, Template and Bindables rows; Antora pages; `reactivity.png` replaces `reactivity-graph.png`.
- [x] 4.4 `bun run build`.
