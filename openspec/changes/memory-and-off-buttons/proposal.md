## Why

Feature R99/8 (group 3, audit 8, first part, M). Depends on no other change of this round.

Memory uses other controls than the rest: plain text buttons as filters and a reversed checkbox "Hide framework frames". Two disabled buttons cannot be reached by keyboard, so nobody can read why. Clear promises to clear when nothing is there.

## What Changes

- The kind filters of the creation graph are chips. "Hide framework frames" becomes the chip "Framework", off at first.
- The record button has a title for Stop while it records.
- "Check for leaks" and "Jump to state" stay in the tab order while they are disabled and say why.
- Clear says that there is nothing to clear, in every tab, as Problems does.

**Aurelia 1:** same; "Subscriptions" stays grey where a kind is not found.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `memory-tab`: Title of Stop; Creation flame graph; Framework-only stacks and the creator; Creation frame detail; Disabled leak check says why
- `store-tab`: Time travel disabled
- `devtools-panel`: Clear says when nothing is there

## Impact

- `creation-flame.ts|html`, `memory-tab.ts|html`, `store-tab.html`, the toolbars with Clear, `src/sidebar/button-keys.ts`
- Bytes: 0 in the hook files.
