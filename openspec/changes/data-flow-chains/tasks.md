# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build`, rebuilt fixtures (`dist` and `dist-prod` for v2, `build` for v1) and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Modes

- [ ] 1.1 Hook unit: mode names from the enum values (v2 1/2/4/6, v1 0/1/2/3); `fromView` (4) no longer shows as twoWay; v1 `to-view`/`two-way` strings replaced.
- [ ] 1.2 `inspector-view` unit: Template mode column words and titles, "event" for listeners; Bindables mode badge.

## 2. Hook data flow

- [ ] 2.1 Unit (fakes): `getDataFlow` errors, empty, ordering; `from` up to 8 hops with `cut`; literal and expression sources stop.
- [ ] 2.2 Unit: `reacts` order and labels; `to` with child listeners and DOM targets.
- [ ] 2.3 Unit (v1 fakes): modes, from, to, callbacks, `@computedFrom` getters; `v1Note`.
- [ ] 2.4 `getReactivity` and its types deleted; budget check (≤ 50 ms on the largest fixture component).

## 3. Section UI

- [ ] 3.1 `inspector-view` unit: rows, summaries, groups and copy of design exactly; expansion rules; states.
- [ ] 3.2 Unit: hop buttons select component and focus the property row, announce; callback/getter buttons call Open in Sources.
- [ ] 3.3 Delete `reactivity-graph-view` (both `main.ts` registrations), the switch and its setting; narrow CSS (D8).

## 4. Fixtures, e2e, docs, build

- [ ] 4.1 Fixtures: v2 and v1 `counter` chain and `counter-badge` (design "Fixtures"); fix e2e that read the counter's old binding.
- [ ] 4.2 E2E real DevTools v2: chain groups of `counter` `value`; "app · counter" selects `app`; Template shows `fromView` on a from-view binding. v1: `twoWay`, Comes from, note. Update `reactivity*.spec.ts`.
- [ ] 4.3 Sync `openspec/specs/reactivity-section`, `reactivity-inspection`, `component-inspector`; user guide Reactivity and Template rows; Antora pages.
- [ ] 4.4 `bun run build`.
