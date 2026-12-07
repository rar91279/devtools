# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Hook

- [ ] 1.1 Hook unit (Aurelia 1 fakes): shape walk patches each prototype once with a mangled class name; count only while `isAttached`; one count per `updateTarget` (a `call` that reaches it counts once); owner through a `repeat` view; unknown binding re-indexes once and is not counted; zero work while off (one flag check); recent update description from `targetProperty` and `sourceExpression`.
- [ ] 1.2 Implement D1-D3 and the v1 part of D4 (`updates.ts`; owner index in `v1.ts` or `v1-bindings.ts`); every page patch inside `try`.

## 2. UI

- [ ] 2.1 Unit: Settings shows the Track updates row on Aurelia 1; Clear counts present on Aurelia 1; Alt+U toggles on Aurelia 1 and announces "Track updates on"; the inspector shows the Updates section on Aurelia 1; no "Track updates needs Aurelia 2" anywhere.
- [ ] 2.2 Implement D4, D5 (remove the v1 guards and the text).

## 3. E2E, docs, build

- [ ] 3.1 E2E (`aurelia1-devtools.spec.ts`): Settings shows Track updates; with it on, Increment flashes `counter` and its row shows a count badge; the Updates section lists "text ← value"; Alt+U turns it off.
- [ ] 3.2 Sync `openspec/specs/component-update-highlighting`, `component-inspector`, `devtools-settings`; user guide "Track updates" (Aurelia 1 bullet), "Aurelia 1 limitations"; Antora `settings.adoc`, `components.adoc`.
- [ ] 3.3 `bun run build`.
