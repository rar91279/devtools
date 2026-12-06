# Design

## Context

`createStoreInspector` (`src/hook/store.ts`) keeps per store an `entry` with records, `current` and the Redux-style `connection`; `storeJumpTo` and `storeImport` send `{ type: 'DISPATCH', payload: { type: 'JUMP_TO_STATE' }, state: json }` to `connection.listeners[0]` and fail with `time-travel-unavailable` without a connection. The Store tab renders the state with the shared `property-list` in read-only mode. `property-list` already supports edit (single click, Enter, More actions > Edit) with pending and error states, and `parseNewValue` for typed input.

## Decisions

**D1 Hook call.** `storeEditState(name, path, value)` (`path` is a `PropertyPath`, the same segments the Store tab already uses as keys) runs through `command()`: copies the store's current state with the existing `copy()`, walks the path (missing step: `{ error: 'The value at <path> is no longer there' }`), refuses a target that is an object or array (`{ error: 'This value cannot be changed here' }`), sets the leaf, sends the new JSON through the connection listener like `storeJumpTo`, then pushes a record with action `{ type: '@edit', path: '<path text>', value }` and makes it current. The record is pushed even while the log is paused (an edit is the user's own action and must stay undoable). Returns `{ ok: true } | HookCallError`, never throws.

**D2 Which values.** Editable when all hold: the store has time travel, the selected row is the current row, the value is a string, number, boolean or null, and the state is not `tooLarge`. Elsewhere the value has no edit control; on a non-current row of a time-travel store the title of a string, number, boolean or null value is the value with "Jump to this row to edit its state." on a second line; object and array values keep the value as title. Add item, Add property and Delete are not offered in the Store.

**D3 Store tab.** The edit commits through the debug host; on success the tab reloads the log (the new `@edit` row appears selected and current) and announces "Page state changed: <path>". Errors show under the row as "Couldn't set value: <error>" (the inspector's words). Row label: "@edit <path>" (for example `@edit user.name`). Its payload section shows `{ path, value }`; Changes lists the one path.

## Copy

- Row label: "@edit <path>"
- Live region: "Page state changed: <path>"
- Error: "Couldn't set value: <error>" with the hook errors "The value at <path> is no longer there" and "This value cannot be changed here"
- Title on a non-current row's value: "Jump to this row to edit its state."

## Risks

A store whose middleware or reducer relies on seeing every change as a real action does not see the edit; the same is true for Jump and Import today, and the `@edit` row makes it visible.
