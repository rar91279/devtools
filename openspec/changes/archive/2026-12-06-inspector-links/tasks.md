# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Hook

- [x] 1.1 Hook unit: `extractContainerHierarchy` fills `ownerId` for owned ancestors and the root, leaves plain child containers without it (fake controller chain).
- [x] 1.2 Hook unit: `getSlotNode` for `au-slot` and native `slot` (first element, first node, `empty`), index matches `getSlotInfo`; a v1-shaped controller too.
- [x] 1.3 Hook unit: `getServiceSource` for a class registration, a factory, an instance (constructor), a plain value (`no-class`), mangled resolver (`_state` rule).

## 2. Inspector links

- [x] 2.1 `inspector-view` unit: owner link buttons, labels, text for ancestors without `ownerId`, panel `selectComponent` vs pane `openPanel`, gone announcement.
- [x] 2.2 `inspector-view` + `panel-app` + `router-tab` unit: "Show in Router" panel only; `showComponentRoute` match and fallback.
- [x] 2.3 `inspector-view` + debug host unit: slot Reveal button only on filled rows, `revealSlot` eval, success and `empty` announcements.

## 3. Services

- [x] 3.1 `services-tab` + debug host unit: both buttons with labels and titles, `navigate(inspectSource('getServiceSource', …))`, editor target `service`, `no-class` announcement, editor unavailable reason.

## 4. E2E, docs, build

- [x] 4.1 E2E: owner link selects the parent in Components (`inspector-devtools.spec.ts`); Show in Router selects the routed component's route (`router-devtools.spec.ts`); slot Reveal selects the projected element in Elements (`inspector-devtools.spec.ts`, Elements selection through `$0` in the frontend as existing reveal tests do); Open in Sources for `ScopedCounter` shows `src/services.ts` (`services.spec.ts`). Add a filled default slot to the v2 fixture only if none exists (no package change).
- [x] 4.2 Sync `openspec/specs` (`component-inspector`, `services-tab`, `panel-router-tab`); user guide Inspector and Services; Antora `components.adoc`, `services.adoc`, `router.adoc`, `elements-pane.adoc`; refresh the touched screenshots.
- [x] 4.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
