## Why

Feature R102/3 (group 2, S). Depends on item 2 (the restore it keeps alive).

While an iframe reloads it has no document for a moment. When the panel asks it in that moment, Chrome answers `E_NOTFOUND`, as for a removed iframe. The panel then says "The frame of the selected component is gone." and goes back to the top page, although the iframe is there.

## What Changes

- Before an iframe counts as gone, the panel asks the top page whether the iframe is still there.
- A removed iframe still counts as gone at once.
- An iframe that is there is asked again, as one whose app starts late.

**Aurelia 1:** the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `frame-selection`: Selected frame disappears; A frame without a document is not gone yet; Gone frames are not listed

## Impact

- `src/sidebar/sidebar-debug-host.ts` and its tests
- No hook bytes: the question is a code text of the panel
