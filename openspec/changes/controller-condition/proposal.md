## Why

Round 82, user decision 2026-12-21: Inspector small finding 3.9 of `docs/team/tab-review-2026-12-21.md`. The Template controllers rows of `if`, `else`, `switch` and `case` show only "if active": the developer cannot see which condition decides it. Only `repeat` has its expression today.

## What Changes

- The inspector's template controller rows for `if`, `switch` and `case` show their value expression (`if isEditing active`), read from the controller's `value` binding when the Template section is read (on demand). `else` shows the expression of its `if` when the hook can pair them cheaply, else nothing.
- Noise (NI4): the tree does NOT get a condition badge. It would put new text on every tree row and the expression into every tree read (hook bytes and transport on each refresh); the inspector row answers the question when the controller is selected or its host is inspected.

## Capabilities

### Modified Capabilities
- `component-inspector`: template controller rows carry the condition expression.

## Impact

`src/hook/template-snapshot.ts` (Aurelia 2, at most +200 bytes in `build/hook.js`), unit specs, e2e text for the `if` row, docs line. Aurelia 1: the row stays as it is if its template controller read has no binding to unparse (say so in the commit body); no panel change.
