## Why

Feature R100/10 (group 4, review point 10 and a decision of the user, S). Depends on nothing.

Export writes a file, and Import shows a text box that cannot open it. Jump to state has no key.

## What Changes

- A button `Open file…` in the import box fills it. If the text holds `[hidden]`, Apply is off: `Some values were hidden when this was saved. Replace [hidden] first.`
- `Pin in log` gets the tooltip `Shows this value after each action, as a column in the log`.
- `store.adoc` says in one sentence why there is no Skip.
- Alt+Enter in the log jumps to the selected state. A click, Enter and a double-click never change the page. Tooltip `Jump to state (Alt+Enter in the list)`.

**Aurelia 1:** the same; without time travel neither Import nor the key does anything.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `store-tab`: Jump to state; Keyboard; Import opens a file; Pin a state path
- `devtools-panel`: Arrows select in every list

## Impact

- `src/panel/tabs/store-tab.ts|html`, `src/sidebar/list-keys.ts`, `src/sidebar/components/property-list.html`, `src/shared/shortcuts.ts`
- Bytes: 0 in the hook files.
