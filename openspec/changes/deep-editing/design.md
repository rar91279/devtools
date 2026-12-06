# Design

## Context

`property-list.ts` `commitEdit` calls `setPropertyById(instanceId, name, value)` for depth 0 and `debugHost.updateValues(owner, property)` otherwise; the hook's `updateValues` assigns `debugValueLookup[debugId].instance[name]`. Rows already carry a console path (`row.path: ConsolePathSegment[]`, used by Log to console), which is the path this change writes along.

## Decisions

**D1 Hook calls.** In `src/hook/property-path.ts`:
- `setPropertyPath(componentId, path, value)`: `path.length === 1` delegates to `setPropertyById`. Otherwise walk `viewModel[path[0]]…` to the parent of the last segment. Parent array and numeric key: `parent.splice(key, 1, value)`. Plain object: `parent[key] = value`. Map, Set, a getter-only property or a frozen parent: `{ error: 'This value cannot be changed here' }`. A missing step: `{ error: 'The value at <dotted path> is no longer there' }`.
- `addPropertyEntry(componentId, path, key, value)`: target array: `push(value)` (key ignored); target plain object: `key` required and not already present, else `{ error: 'A property named <key> already exists' }`; assignment.
- `deletePropertyEntry(componentId, path)`: parent array: `splice(i, 1)`; parent plain object: `delete parent[key]`.
All return `{ ok: true }` or `{ error }`, never throw. The dotted path is the Log-to-console label (`users[0].name`).

**D2 Values.** The editor keeps `convertEditedValue` for edits of a known type. New values ("Add item", "Add property") are read as: number, `true`, `false`, `null`, a JSON object or array, a quoted JSON string, else the text as a string.

**D3 UI.** More actions (⋯) on a nested row of an editable list: "Edit value" (primitives, as today), "Delete". On an array row: "Add item"; on a plain object row: "Add property". "Add item" opens one inline field under the last child (`aria-label="New item value"`); "Add property" opens two (`aria-label="New property name"`, `aria-label="New property value"`). Enter adds, Escape cancels, focus returns to the parent row. Delete has no confirmation; the row goes away when the page confirms. Errors show on the parent row as "Couldn't set value: <message>" (`role=alert`), as today.

**D4 Clean-up.** Remove the hook's `updateValues` and the host's `updateValues`; `commitEdit` always uses a path call for an owner with `instanceId`, else the list's `setValue` (Services State, top level only, unchanged).

## Copy

- Menu: "Add item", "Add property", "Delete".
- Field labels: "New item value", "New property name", "New property value"; placeholder of the value field: "Number, true, false, null, text or JSON".
- Errors: "This value cannot be changed here", "The value at users[0].name is no longer there", "A property named role already exists".

## Risks

`delete` on an object key that Aurelia 2 observes leaves the observer in place; bindings to that key show `undefined` only after their next read. Documented in the user guide.

## Implementation notes

- The Custom attributes list is not editable today, so nested editing covers Bindables and Properties; Custom attributes stay read-only.
- A list that writes through `setValue` (Services State) keeps nested rows read-only and offers no Add or Delete, because `setServiceProperty` has no path.
- After Add or Delete the parent row's expanded value is read again (`getExpandedValue`), so the new or removed row shows once the page confirms.
- Enter in a nested editor used to commit as a top-level name; it now commits with the row path.
