## Context

`property-list` opens an editor with `beginEdit` (`isEditing = true`, the input has `focus.bind="true"`) and closes it from the input's `blur` (`commitEdit`, which cancels when the text is unchanged). `cancelEdit(property, event)` (Escape) queues `focusRowOf(property)`: a `queueTask` that focuses `.property-row[index]`, the index taken when it was queued. A save (Enter or blur) calls `applyEdit`: the row is pending until the write resolves; the write makes the page push `property-changed`, which `applyPushedValue` applies (held while editing). The shell may also replace or re-read rows (`refreshSelectedValues`, a component re-read after a tree change). The QA diagnostic showed lost edits, not slow writes.

Contracts (architecture section 4): no change to the eval boundary, the push stream or `types.ts`.

## Decisions

### D1 Reproduce before fixing

Rendered unit tests with `createFixture` and `tasksSettled` (pattern in `tests/property-list.spec.ts`):
- (a) Escape on an open text field, then at once a click on the same value (before `tasksSettled`): the field must be open and focused after the tasks settle.
- (b) Enter save with a write that stays pending, a click on the value while pending, then the write resolves and the push arrives: the field stays open with the text typed into it.
- (c) the same as (b) for a `date` row.
- (d) the same as (a) for another row of the list (the queued focus names row A, the user opens row B).

The e2e (`DevTools` panel, Aurelia 2 and Aurelia 1 fixtures) clicks the value again right after Escape and right after Enter, with no wait for the pending state, types and saves, and expects the page to show the new value within 500 ms. Record which cases fail and the cause in Results before changing product code.

### D2 Queued row focus yields to an open editor (likely cause of a and d)

`focusRowOf` checks when the task runs, not when it is queued: if any row of this list is editing (or `document.activeElement` is inside this list's `.property-editor`), it does nothing; it also looks the row up by its property at run time instead of the index taken earlier. One branch in the existing helper; every caller (Escape, menu actions, add, delete) gets it.

### D3 Editing survives the write and its re-render (likely cause of b and c)

Depends on D1's finding:
- if the row's element is recreated (the keyed `repeat` sees a new key, for example a key that includes the type or value, or the shell replaced the `Property` object), the editing state follows the row key (name plus path): the list carries `isEditing`, the draft text and `dateDraft` to the replacing row, or the shell updates rows in place as `refreshSelectedValues` already does;
- if an in-flight `applyEdit` resolution writes over a reopened row (`property.value`/`type` restore on error, `isPending` toggles), the resolution leaves an editing row's draft alone and only applies through `applyHeldValue` when the edit ends.
No new state object: the existing `Property` flags.

### D4 Remove the QA retry

`open()` in `e2e/tests/date-edit-devtools.spec.ts` stops waiting for the pending state and clicking again, and each save is made once. The spec runs 10 times in a row headless.

## Risks / Trade-offs

- D2 may skip a row focus a keyboard user expected after Escape if another editor opened in between; that editor has focus, which is what the user asked for.
- D3's exact place is open until D1 records the cause; the change stays in `property-list` unless the replacement comes from the shell.

## Results

- D1 unit (today's code): (a) and (d) failed, the queued `focusRowOf` task focused the row index taken at Escape time after the new field had opened, and its `blur` closed it. (b) and (c) passed: rows are updated in place and a push is held while editing.
- D1 e2e (today's code, retry removed): the Escape reopen failed in the panel on both fixtures. The date spec passed in the panel and failed in the Elements pane after Escape: `cancelEdit` removes the field before the keydown reaches the document, so the DevTools key forwarder (it skips keys only while an input has focus) took Escape and opened the drawer, which took focus from the next field (`document.hasFocus()` false). Reopen right after a save passed everywhere.
- Fix: D2 as planned (the task skips while this list has an open `.property-editor` and looks the row up when it runs), plus `stopPropagation` on Escape in the value field and the add field. D3 needed no change.
- D4: retry removed from `open()` and `save()`; the date spec and the Escape reopen scenario ran 10 times each headless (`--repeat-each=10`, 50 runs), all green.
