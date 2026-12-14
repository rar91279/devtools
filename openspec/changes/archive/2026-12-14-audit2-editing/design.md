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

Built on 9055c117 in 34a85206 (audit 1, 10, 20), f925d706 (audit 19), a94ab20b (e2e) and 174e01f5 (docs, spec sync).
- D1: `commitEdit` compares the raw text with `editorText(property)` (the text the editor opened with, since pushes are held while editing) instead of a stored `startText`, and compares untrimmed, so `" Ann"` over `"Ann"` still writes. Unchanged text closes the editor through `cancelEdit`, which also applies a held push.
- D2: the helper is `pushedType(value, current)` in `format.ts`. Objects keep their type, and so does text on a row that is not a plain primitive: the hook now sends BigInts and symbols as text (`10n`, `Symbol(id)`) and `applyExpandedValue` pushes collection previews, so `typeof` alone would turn those rows into strings. Set in `applyPushedValue` (which covers `refreshSelectedValues` and `applyPropertyPush`) and in `onPropertyChanges`.
- D3: the BigInt branch accepts `/^-?d+$/` only, so hex text is rejected too.
- D4: the reset runs only when the component key changes, so a refresh of the same component keeps its result.
- Unit: property-list, sidebar-app, inspector-view, inspector-reactivity, format: 430/430; each new test failed first (the shell type check was confirmed failing with the shell change stashed).
- E2E (headless): editing-gaps-devtools 7/7, including the new test on Aurelia 1 and 2, which fails on the old build (`this.selectedUser === null` was `false`); aurelia1-devtools, map-set-editing, inspector-devtools, live-map-set, hook-live-state 76/76; property-watch(-devtools), store-devtools, iframe-apps 40/40.
- `bun run lint` zero warnings. Senior Engineer review (own read of the diff): approve, no should-fix findings; open edge: a real string pushed onto an `object` row keeps type `object`.
