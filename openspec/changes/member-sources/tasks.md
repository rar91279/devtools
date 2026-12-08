# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. `dist/build/prehook.js` stays byte-identical (3753 bytes). Page-facing code inside `try`, the page's error rethrown unchanged.

## 1. Hook

- [x] 1.1 Failing unit first: `memberSource` on a setter-only accessor returns the setter's original; `watchSource` returns the original of a function callback, the member source for a key callback and `{ error }` for an unknown index; `definitionInfo` lists watches with expression and callback on Aurelia 2 and null on Aurelia 1; the template snapshot gives `click.trigger="save()"` the member `save` and `click.trigger="a = 1"` none (both versions).
- [x] 1.2 Implement D1 (setter fallback), D2 hook side (`watchSource`, `getWatchSource`, `DefinitionInfo.watches`) and D3 hook side.

## 2. Panel

- [x] 2.1 Failing unit first (`tests/inspector-view.spec.ts`): Open in Sources on a Computed row asks `openMemberSource` with the getter name and shows the failure text on an error; the Watches row expands to one line per watch and its button calls `openMemberSource` or `openWatchSource`; a Template event row shows the buttons only with `member`; editor targets `member` and `watch` map to `getMemberSource` and `getWatchSource`.
- [x] 2.2 Implement the panel side (`inspector-view.ts|html`, `sidebar-debug-host.ts`, `editor-open.ts`), buttons in `open-actions`.

## 3. E2E

- [x] 3.1 v2 fixture `counter`: Computed `doubled` opens in Sources at the getter; Definition › Watches lists `value` and its `logValue` callback opens in Sources; a Template event row opens its member. Aurelia 1 `counter` `doubled` (`@computedFrom`) opens in Sources, three times.
- [x] 3.2 D4: the property filter on `counter` keeps the Computed `doubled` row for `doub` and hides it for a value text.

## 4. Close

- [x] 4.1 User guide and Antora `components.adoc`: Computed actions, the Watches list, event binding actions.
- [x] 4.2 Sync spec `component-inspector`; `openspec validate member-sources --strict`.
- [x] 4.3 Senior Engineer code-quality review; fix should-fix findings. (One must-fix: the editor tooltips showed raw template text; fixed in `630edde`.)
- [x] 4.4 `bun run build` so `dist/` is current.
