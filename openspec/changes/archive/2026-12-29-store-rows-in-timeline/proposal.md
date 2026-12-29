## Why

Feature R100/11 (group 4, decision of the user, M). Depends on R100/5 (the words of a cause).

The Timeline shows clicks, messages, navigations and errors, but not the action between a click and its messages.

## What Changes

- While the Timeline records, each store action is a row, with the type `Store`.
- An action whose click has a row keeps it as its cause; an action after a timer or a request gets its row too.
- Filter, exclude, save and load work as for other rows.
- No hook byte. If a part needs one, that part is dropped and written down.

**Aurelia 1:** aurelia-store sends the same records.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `timeline-tab-ui`: Store actions as rows; Store rows are rows like others

## Impact

- `src/panel/tabs/timeline-tab.ts|html|css`, `src/panel/timeline-file.ts`, `src/sidebar/devtools-shell.ts`, `src/shared/exclude-rules.ts`, `src/shared/types.ts`
- Bytes: 0 in the hook files.
