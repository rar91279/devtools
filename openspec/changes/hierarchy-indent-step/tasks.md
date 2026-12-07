## 1. Guard first

- [x] 1.1 `misplaced()` in `e2e/helpers/indent.ts`: a child is misplaced unless its first visible content is 12 px (± 2 px) right of its header's disclosure; run the Internals e2e and see it fail on the current CSS (every section body at 0 px).

## 2. Fix

- [x] 2.1 Shared `.section-body` gets a `--space-4` left padding.
- [x] 2.2 Bodies with their own padding follow the step: Leak check "Kept for reuse" (text and list one step in, list without bullets), Timeline Component body; Timeline Event links and the inspector's Errors button drop their own side offset.
- [x] 2.3 Indent e2e green: inspector-devtools (both fixtures, both surfaces), leak-check-panel, router-tab, services, store, timeline; plus plugins, aurelia1-devtools, sidebar, panel-components, reactivity, leak-check-devtools.

## 3. Docs, build

- [x] 3.1 Requirement text updated in `hierarchy-indent` and synced into `openspec/specs/component-inspector` and `openspec/specs/devtools-panel`.
- [x] 3.2 `docs/team/design-constraints.md` records the one-step rule; roadmap item 0 has a status line.
- [x] 3.3 Docs screenshots regenerated; images without section bodies reverted as noise.
- [x] 3.4 `bun test`, `bun run lint`, `bun run build`.
- [x] 3.5 Senior Engineer code-quality review. (changes requested; both findings fixed in `463abe0` and `eaf64de`: every top-level section is measured, Route and Evaluate bodies indent one step)

## Result

All indent checks pass with the exact step. Reactivity flow groups are not `.section-header` sections and keep their own offset under the flow name; the helper does not measure them.
