## Context

`more-menu` renders its entries only while it is open, and `pressKeyButton` finds only rendered buttons. So Alt+L would die with the button. Services solved it with a key listener of its own (`isLogShortcut` in `services-tab.ts`), the inspector too.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Every place of `Log to console`: message, subscriber, leak row, service, component, value rows, result of Evaluate.
2. That Alt+L in Messaging works with the menu closed, from outside the tab body (`tests/messaging-tab.spec.ts`).
3. Which lists have a double-click, and which row titles say where it leads.

## Decisions

- Messaging listens for Alt+L as Services does; share the listener instead of a third copy.
- First entry means: before every other entry of the menu, also in the inspector and in value rows. "Edit value" stands before it today; it goes second.
- The result of Evaluate keeps its button: it has no menu, and a menu for one entry would hide it.
- Leak rows get a "…" menu with the title of today; Alt+L stays without effect there, because no row is selected.
- A row title gets the words "Double-click or Alt+Enter: <where it leads>" only where it does not say so yet.
- The Store has no double-click. Its own line comes with R100/10.

## Risks

- One click more for the payload of a message; Alt+L is the short way.
