## Why

The round 49 QA (`qa49.txt`) left one UX note: an editable value's field (date or any type) opened within about a second of a save, or right after Escape, closes at once. The row focus that `cancelEdit` queues (`focusRowOf`, `queueTask` in `src/sidebar/components/property-list.ts`), or the list re-render after the write, takes focus from the new field; its `blur` handler commits the unchanged text and closes it. The date e2e only passes because QA added a retry to its `open()` helper (`835937db`, `01445cd4`). A person clicking fast loses the edit they just started.

Roadmap feature id: `editor-reopen-focus` (roadmap "Next: round 50", item 1). Dependencies: none; builds on the archived `date-value-editing`.

## What Changes

- Reproduce first: a rendered `property-list` unit test and an e2e that reopen a field right after a save and right after Escape, failing on today's code.
- Fix once in the shared `property-list` code: a queued row focus never takes focus from an open editor, and a field opened while the write after a save is pending or its push arrives stays open with the user's text.
- The QA retry in the date e2e's `open()` and save loop is removed, so the spec proves the fix.

No new permission, dependency or manifest change. No hook or pre-hook change.

Aurelia 1: works the same; the property list is shared, so the e2e runs on the Aurelia 1 and Aurelia 2 fixtures.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-live-state`: a field reopened right after a save or Escape stays open.

## Impact

- `src/sidebar/components/property-list.ts` (and `.html` only if the cause is a template binding); possibly `src/sidebar/devtools-shell.ts` if the cause is a row replacement on re-read.
- Tests: `tests/property-list.spec.ts`; `e2e/tests/date-edit-devtools.spec.ts` (retry removed) and a reopen scenario for a text or number row in `e2e/tests/editing-gaps-devtools.spec.ts`.
- Docs: none (behaviour the guide already describes).
