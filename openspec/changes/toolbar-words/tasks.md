# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Record, Clear, Pause

- [ ] 1.1 `timeline-tab` and `profiler-tab` units: visible text "Stop" while recording; Timeline empty text.
- [ ] 1.2 Store, Messaging, Router history units: Clear shows "Clear", disabled when empty; Messaging "Pause"/"Resume"; Store `aria-keyshortcuts="Control+L"`.
- [ ] 1.3 Profiler unit: no view switch and Clear disabled without a profile.

## 2. Timeline chips and rows

- [ ] 2.1 Unit: chip "✓" when on; labels Events, Messages, Lifecycle, Navigation, Errors; Type column words; v1 renders three chips and no note; "click: handler threw".
- [ ] 2.2 Unit: no count; drop notice text and "Change limit" opens Settings at the buffer field.

## 3. Store and Messaging

- [ ] 3.1 `store-tab` unit: no Reset, Shift+R does nothing; no Hide matching; no picker or label with one store, select with two; "current" pill; no Show in Timeline on `@init`; new empty text. Remove the Shift+R row from `shortcuts.ts` and `shortcuts.adoc`.
- [ ] 3.2 `messaging-tab` unit: "Include Aurelia's own messages" off by default hides `au:` messages and the framework group; checking it shows them.
- [ ] 3.3 `services-tab` unit: chip labels at narrow width.

## 4. E2E, docs, build

- [ ] 4.1 E2E: Timeline Record -> "Stop" -> "Record"; v1 chips; Store toolbar without Reset; Messaging router channels after checking the box.
- [ ] 4.2 Sync `openspec/specs` (`timeline-tab-ui`, `profiler-tab-ui`, `store-tab` incl. "Keyboard", `messaging-tab` "Message log", `ui-states`); user guide Timeline, Profiler, Store (how to go back to the initial state with Jump to state), Messaging; Antora pages and shortcuts.
- [ ] 4.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
