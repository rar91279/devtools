## Why

Feature R100/3 (group 1, review point 6, S). Depends on nothing.

Aurelia warnings are in Problems only while the Timeline records. The tab says so only in the Warnings view, and the guide says that nothing has to record.

## What Changes

- The line `Aurelia warnings appear here while the Timeline records.` also stands below the list in All, only while the Timeline does not record and no warning is listed.
- The guide names the exception.

**Aurelia 1:** the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `problems-tab`: Filter by errors or warnings

## Impact

- `src/panel/tabs/problems-tab.ts|html`
- Bytes: 0 in the hook files.
