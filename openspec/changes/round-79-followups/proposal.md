## Why

Round 80 item 0, the carry-over of the round 79 QA report (`docs/team/roadmap.md`, round 79 status). No product defect is open. The ponytail review left one should-fix and one nice-to-have.

- Review 1: `file:` misses components kept as `folder/index.ts`. `SourceLocator.sourcesMatching` turns every script source under the path into a component name from its file name, so `components/user-card/index.ts` becomes "index" and `file:components/` says "No components match".
- Review 2: the outline write time counts a child's work twice. The time is the Profiler's measure around one `updateTarget` call; when a parent writes a child's bindable, the child's own writes run inside that call, so the parent's label includes them and the child's label shows them again.

## What Changes

- Review 1: when a source's file name is `index` (any script extension), the folder name is the component name. One line in `sourcesMatching`, one unit case.
- Review 2: docs and spec sentence, no code: the time includes the work a write starts, such as a child's own writes. Subtracting nested writes would add hook bytes on every write while profiling for a label that is only a hint.

## Capabilities

### New Capabilities
(none)

### Modified Capabilities
- `component-tree-ui`: File search word names the folder for `index` files.
- `component-update-highlighting`: the write time says it includes work a write starts.

## Impact

`src/sidebar/source-locator.ts`, `tests/source-locator.spec.ts`; `docs/user-guide.md` (Components search words, Track updates), `docs/antora/modules/ROOT/pages/components.adoc`, `settings.adoc`. 0 hook bytes. No UI text added (UX noise check: none needed). Aurelia 1 and 2 alike.
