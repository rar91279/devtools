# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181). Rebuild the v1 fixture before e2e.

## 1. Counts

- [ ] 1.1 Unit (v1 doubles): two bound custom elements, one `repeat` with 3 views, 10 bindings, 2 channel handlers and 1 class handler, a signaler with 1 binding → `components` 2, `views` 3, `bindings` 10, `messageSubscribers` 3, `signalSubscribers` 1 (D1).
- [ ] 1.2 Unit: no `BindingSignaler` created → `signalSubscribers` 0 and none is created.

## 2. Leak check

- [ ] 2.1 Unit: `startLeakCheck` on v1 returns `{ step: 1 }`; an unbound v1 component alive after the fake GC with a window `resize` listener added in `attached` is reported with "Still listening on window for "resize" (added in attached())" (D2, D4).
- [ ] 2.2 Unit: a component whose view is the `view` of a bound `If` with `cache` is in "kept" (D3).
- [ ] 2.3 Unit: the end of the check restores `Controller.prototype.unbind`.

## 3. Panel

- [ ] 3.1 Memory tab unit: on Aurelia 1 there is no Aurelia 1 line and "Check for leaks" is shown.

## 4. Fixture, E2E

- [ ] 4.1 v1 fixture: `leaky-panel` (listener in `attached`, `leaky:ping` subscription in `bind`) and `?leak` "Toggle leaky panel" on Home (`if` with `cache: false`); normalize `bun.lock`.
- [ ] 4.2 `aurelia1-devtools.spec.ts` (or a v1 block in `memory-devtools.spec.ts` / `leak-check-devtools.spec.ts`): two snapshots around opening User 1 show "+1" for Components on the page; the leak check with two toggle round trips lists `leaky-panel ×1` with the resize and `leaky:ping` reasons.

## 5. Docs, build

- [ ] 5.1 Sync `openspec/specs/memory-inspection`, `memory-tab`, `leak-check`; user guide Memory tab, Check for leaks (v1 note on cached views), Aurelia 1 limitations (Memory row); Antora `memory.adoc`, `aurelia-1.adoc`.
- [ ] 5.2 `bun run build`.
