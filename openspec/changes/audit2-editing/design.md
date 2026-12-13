## Context

Audit file `audit-round-39.md`, change `audit2-editing`; HEAD `f2d320f2`. `property-list.ts`: `commitEdit` near 476-499, `addFromMenu` near 335-342 (anchor near 339), `applyPushedValue` near 679-693, `convertEditedValue` BigInt branch near 652-657, `samePath` at 98. `devtools-shell.ts`: `refreshSelectedValues`, `applyPropertyPush`, `onPropertyChanges` near 656-695. `inspector-view.ts`: `componentChanged` near 469-494, the Evaluate run near 1405-1412. Line numbers are re-grepped before each edit.

## Goals / Non-Goals

**Goals:**
- The page receives a write only when the user changed the text.
- A row's type always matches its value after a push.
- Every rejected edit says why.
- Evaluate output always belongs to the shown component.

**Non-Goals:**
- Typing in the hook's push payload (the panel derives a primitive's type itself, D2).
- Pushed object values: their rows already refresh through the expand path.

## Decisions

D1 (audit 1). The editor keeps the text it opened with (`startText`). `commitEdit` returns without a write when the trimmed raw text equals `startText`, for blur, Enter and Tab alike; the editor closes as on Escape. This also covers a stale type: no conversion runs when nothing was typed.

D2 (audit 1). Wherever a push sets `value` on a row (`applyPushedValue`, `refreshSelectedValues`, `applyPropertyPush`, `onPropertyChanges`), a primitive value also sets `type`: `value === null ? 'null' : typeof value` (`'undefined'`, `'string'`, `'number'`, `'boolean'`, `'bigint'`, `'symbol'`). Object values keep their type. One shared helper `primitiveType(value)` in `src/sidebar/format.ts` (beside `typeClass`) serves all four places.

D3 (audit 10). The BigInt branch of `convertEditedValue`: empty text gives `{ applied: false, error: 'Enter a whole number' }`, and a `BigInt()` throw gives the same error. The text matches the number branch's "Enter a number".

D4 (audit 19). `componentChanged` clears `expressionResult`, `expressionError` and `resultExpression`. The Evaluate run keeps the component key it started with and drops the answer when the key changed after the `await`. The typed expression text stays (the user may want to run it on the next component).

D5 (audit 20). The add-form anchor filter uses `samePath(r.path.slice(0, row.path.length), row.path)` instead of segment identity.

## Risks / Trade-offs

- D1: a user who wants to rewrite the same text to force a setter call can no longer do so by blur; Enter on unchanged text does nothing either. Chrome DevTools behaves the same.
- D2: four call sites; the helper keeps them in one line each.

## Results

(Filled in when built.)
