## Context
Checked at HEAD `cd223d70`. architecture.md section 4: no contract changes, no new `types.ts` type.

| Finding | At HEAD |
|---|---|
| Palette | true: `closed` is set in `finish()` and never reset, `query` neither; `if.bind` in `panel-app.html` reuses the view model |
| Yellow marks in Services | true: the rule in `tree-view.css` covers only `.tree-node mark` and `.property-row mark` |
| D4 | true: `own` in `getDataFlow` starts from observers and view reads; the `@computedFrom` roots of a listed getter are not followed when the root is itself a getter |
| D5 | open: QA suspects a late Elements selection report |
| `links()` repeats `neighbours()`, 237 ms for 300 getters with long arrows | true |
| Overview waits up to 2 s for versions | true, built in `overview-page` |
| Framework hidden in a narrow pane with text | true, built in `search-row-one-behaviour` |
| `sanitize` for router messages | true in `timeline.ts` and `v1-timeline.ts`: the argument is evaluated before `pushNavigation` drops it |
| Memory row in `one-guide/comparison.md` | the change is archived; correct the row there only if the file still exists |
| D1, D2 | fixed by the orchestrator, not in this change |

## Verify first
- D5: reproduce with SLOW=4 through a unit test that delivers the selection report after the restore. Find the cause before changing code. If only a browser shows it, write the e2e spec, say so, and leave the fix out rather than guess.
- D4: a failing unit test on an Aurelia 1 fixture snapshot with three getters in a row.
- Layout time: measure the 300 getter case first. Reusing `neighbours()` is required; a faster layout only if a small change brings it under 100 ms.

## Decisions
- Palette: reset both fields in `binding()`. No new instance per opening is needed.
- `mark` gets one global rule in `base.css`; the two special rules go.
- Watch keeper: the wait doubles from 100 ms to at most 1 s, inside the existing 5 s limit.
- Unregistered elements: escape the tag with `CSS.escape`-free text search (`includes` on the tag start) if that is smaller than escaping for RegExp; rename the shadowed `known`. The keyboard point disappears with `problems-tab`, where the advice is visible text.
- i18n columns: the second handle has no line of its own.

## Risks
- Restoring a selection must not override a selection the user makes during the reload: the existing `previousTree` rule stays.
