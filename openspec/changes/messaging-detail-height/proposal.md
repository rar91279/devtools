## Why

Feature R101/15 (group 5, S). Depends on nothing.

In a low panel of 299 px width the detail of Messaging is 26 px high and cannot be made higher. The least width of the list, 220 px, counts as its height when the panes are stacked.

## What Changes

- When the panes are stacked, no pane asks for more than 96 px of height.
- It holds for every tab, because all use the same split.
- Services still opens with 240 px for its two lists where the detail leaves that room.

**Aurelia 1:** the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `split-pane`: Least height when stacked, Opening height of nested panes

## Impact

- `src/sidebar/components/split-pane.ts`, `src/panel/tabs/services-tab.html`
- Bytes: none in the hook
