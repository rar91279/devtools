## Why

Feature R101/3 (group 1, S). Depends on R101/1 (bytes).

*Copy as JSON* of a payload over 1 MB is cut by the page. The cut text is no JSON any more, so the panel hides only texts under a matching key; an object or a number under it stays readable. *Copy as JSON* of a property has the same gap.

## What Changes

- The page hides before it cuts, for a message and for a property row.
- The panel still hides as before, so an older hook loses nothing.

**Aurelia 1:** the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `messaging-tab`: Message JSON hides before the cut
- `component-inspector`: Copy an object as JSON

## Impact

- `src/hook/message-log.ts`, `src/hook/install.ts`, `src/shared/hide-secrets.ts` (the comment)
- Bytes, measured in a scratch build: `hook.js` +34
