# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. `dist/build/prehook.js` stays byte-identical (3753 bytes). New v1 logic in `src/hook/v1.ts` (R16-5). Page-facing code inside `try`, the page's error rethrown unchanged.

## 1. Messaging owners

- [x] 1.1 Baseline: in the Aurelia 1 fixture (headless, hook only) print the shape of the `refresh` and `locale` signal bindings (class names, `sourceExpression` node names, the interpolation part link). Record it here and fix D2's checks to it.
- [x] 1.2 Failing unit first (D1/D2, `tests/hook-messaging.spec.ts`): v1 listeners of `refresh` list a `text` and an `interp` row with `ownerId`/`ownerName` of `home-page`; `locale` lists a `vc` row with its owner; a binding outside any rendered view has no owner and no error.
- [x] 1.3 Implement `v1BindingOwners` in `v1.ts`, move `scanV1`'s owner part onto it, use it in `readMessagingListeners`/`signalRow`. `tests/hook-resources.spec.ts` passes unchanged.

## 2. Inspector

- [x] 2.1 Failing unit first (D3): a v1 containerless element's template snapshot has `isContainerless: true`, a shadow-DOM one `shadowMode: 'open'`.
- [x] 2.2 Failing unit first (D4): `definitionInfo` on a v1 element whose view resources `<require>` a converter lists it under `dependencies`; a global-only element gives `[]`; a view with a `<slot>` gives `hasSlots: true`; an attribute keeps null.
- [x] 2.3 Implement D3 and D4 (`template-snapshot.ts`, `definition.ts`, the `install.ts` call passes the global resources).

## 3. E2E

- [x] 3.1 Aurelia 1 fixture: Messaging › Subscribers › Signals › `refresh` shows `<home-page>` on each row and Alt+C selects `home-page` in Components; `plain-note`'s Template shows "containerless", `shadow-card`'s "open shadow DOM"; `service-scope` Definition shows Dependencies 1 with `local-tag` in the title; the owner index with the stress list on reads under 50 ms. Run three times.
- [x] 3.2 Aurelia 2 `messaging-devtools` and `resources-devtools` stay green.

## 4. Close

- [x] 4.1 User guide and Antora (D5).
- [x] 4.2 Sync specs `message-bus-inspection`, `component-inspector`; `openspec validate v1-parity-gaps --strict`.
- [x] 4.3 Senior Engineer code-quality review; fix should-fix findings. (Own pass over the diff: no should-fix finding; the v1 owner map lives for one read, the v1↔tree import cycle is call-time only. The separate Senior Engineer review then found one should-fix: Native <slot> read the emulated `view.slots`; fixed in `fbb8770` to `98b3a63`.)
- [x] 4.4 `bun run build` so `dist/` is current.
