## Why

The Store log keeps as many actions as the Timeline buffer setting, 50 to 5000, and renders every one; the Messaging log renders all of its up to 500 messages. With a full log every new action or message, filter keystroke and tab switch pays for thousands of DOM rows and their bindings, held in the panel's heap for as long as DevTools is open. The Timeline solved the same problem in round 23 with a shared window helper.

Roadmap feature id: `virtual-store-messaging-logs` (roadmap "Next: round 26", item 2; closes the rest of backlog #76). Dependencies: after `v1-parity-gaps`; alone in the Store and Messaging tabs.

## What Changes

- Above 300 rows the Store action log and the Messaging message log render only the rows in view plus 20 above and below, over spacers that keep the full scroll height, with the Timeline's shared `windowOf`.
- Keyboard, roving `tabindex`, `aria-selected`, keep place on new rows, selection and Jump to state keep working for rows outside the window (the target row is scrolled into the window before focus).
- The window logic the Timeline, Store and Messaging tabs share moves into `src/sidebar/virtual-window.ts` instead of being copied.
- No visible change.

## v1 behaviour

Panel code shared by both versions; works the same on Aurelia 1.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `store-tab`: ADDED "Long action log renders the rows in view".
- `messaging-tab`: ADDED "Long message log renders the rows in view".

## Impact

`src/panel/tabs/store-tab.ts|html`, `src/panel/tabs/messaging-tab.ts|html`, `src/sidebar/virtual-window.ts` (shared helper), `src/panel/tabs/timeline-tab.ts` (uses the helper, behaviour unchanged), their CSS only if a spacer needs a rule; unit tests; e2e. No hook change, no permission, dependency or pre-hook byte.
