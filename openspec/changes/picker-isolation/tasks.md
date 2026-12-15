# Tasks

TDD: the failing test first. Developers run only the touched spec files (`bun test <files>`, targeted e2e headless) and `bun run lint` (zero warnings); QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. Never assert DOM elements with `toBe`/`toEqual`. No new dependency, permission or manifest change; the pre-hook is not touched. Commit each finished task.

## 1. Catcher stops press events (finding 1, Should fix)

- [ ] 1.1 Failing unit test in `tests/hook-overlay.spec.ts`: bubbling `document` listeners for `pointerdown`, `mousedown`, `mouseup`, `click` must not run when those events are dispatched on the catcher; the click still emits `picked` (delta scenario "Document press listeners do not run").
- [ ] 1.2 Design D1 in `src/hook/overlay.ts`; 1.1 passes; the existing picker unit tests stay green.
- [ ] 1.3 E2e in `e2e/tests/overlay.spec.ts`: a `document` `mousedown` recorder, `startPicker()`, click inside `counter`; no call recorded, `picked` emitted (Aurelia 2; Aurelia 1 too if the file already has a v1 picker case).

## 2. Wheel scrolls what is under the pointer (finding 6, Nice to have)

- [ ] 2.1 Failing unit tests: a scrollable `div` under the pointer gets `scrollBy(0, 100)`; with no scrollable ancestor `window.scrollBy(0, 100)` is called; an element inside a shadow root inside a scrollable `div` finds that `div` (stub `elementsFromPoint`, `getComputedStyle` overflow and `scrollHeight`/`clientHeight` with `Object.defineProperty`).
- [ ] 2.2 Design D2 in `onWheel`; 2.1 passes.

## 3. Docs and check

- [ ] 3.1 Guide and Antora picker paragraph if it says the wheel scrolls the page.
- [ ] 3.2 Fill design Results; sync the delta spec into `openspec/specs`; `openspec validate picker-isolation --strict`.
