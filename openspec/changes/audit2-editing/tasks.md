# Tasks

TDD: the failing unit test first in each group. Re-grep every line reference before editing (lines may have moved). Developers run only the touched spec files and `bun run lint` (zero warnings); QA runs the full suite. Never assert DOM elements with `toBe`/`toEqual`: compare ids and attributes. No hook code; pre-hook, `manifest.json` and `package.json` unchanged. Never a git worktree. Commit each finished group.

## 1. Unchanged edits and pushed types (audit 1)

- [ ] 1.1 Failing unit tests: blur after a `null` push writes nothing and the row's type is `null`; a push of `42` onto a `string` row sets type `number`; changed text still writes.
- [ ] 1.2 D1: `startText` on the editor, no write when the text is unchanged.
- [ ] 1.3 D2: `primitiveType` in `src/sidebar/format.ts`; set `type` in `applyPushedValue` and the shell's `refreshSelectedValues`, `applyPropertyPush` and `onPropertyChanges`; 1.1 passes.

## 2. BigInt edit errors (audit 10)

- [ ] 2.1 Failing unit tests: empty and `1.5` BigInt text give "Enter a whole number" and no write.
- [ ] 2.2 D3; 2.1 passes.

## 3. Evaluate result per component (audit 19)

- [ ] 3.1 Failing unit tests: component change clears result and error and keeps the expression; a late answer for the earlier component is dropped.
- [ ] 3.2 D4; 3.1 passes.

## 4. Add-form anchor (audit 20)

- [ ] 4.1 Failing unit test: "Add property" inside a Map entry anchors after the last child.
- [ ] 4.2 D5; 4.1 passes.

## 5. Close

- [ ] 5.1 Targeted e2e: the property edit specs on both fixtures (Aurelia 1 first).
- [ ] 5.2 `openspec validate audit2-editing --strict` and `openspec validate --all --strict`.
- [ ] 5.3 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 5.4 `bun run build`.
