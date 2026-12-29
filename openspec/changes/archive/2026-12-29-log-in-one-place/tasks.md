## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the first entry of every menu; Alt+L with a closed menu in Messages and Subscribers, not twice; a disabled entry with its reason; the list of shortcuts equals `shortcuts.adoc`.
- [x] 1.3 Move the entries; one shared listener for Alt+L.
- [x] 1.4 `shortcuts.ts` and `shortcuts.adoc`; titles of rows.
- [x] 1.5 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.6 Docs in sync: `messaging.adoc`, `memory.adoc`, `shortcuts.adoc`; one line in `CHANGELOG.md`.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] both fixtures: Alt+L on a message logs its payload; the menu of a leak row logs a weak reference.

## Results

Built. Points of `design.md`:

- **Places:** message, subscriber and leak row had a button; service, component and value rows had a menu entry that was not always the first. The result of Evaluate keeps its button.
- **Alt+L in Messaging** works with the menu closed and the focus outside the tab, in both views. Without a subscriber the entry is off with "Select a subscriber" and the key logs nothing.
- **Double-clicks:** Components tree, Router routes, Messaging names and subscribers, Timeline, Problems. No tooltip said where they lead. Services, Resources, Store and the message log have none.

Decided while building:

- **Where the words stand:** in the tooltip of the name in trees and in the Timeline, whose cells have tooltips of their own, and in the tooltip of the row in Problems and Subscribers. Only where a double-click leads somewhere: not on a cached component, a problem without a component, a name without subscribers or a Timeline row of the page before.
- **First also in a narrow inspector:** Elements, Sources and Editor follow Log to console there.
- **Alt+L in the list of shortcuts** says "Inspector, Services, Messaging" instead of "Any details with the button", because no button is left.
- More requirements contradicted the change and are in the delta, see `proposal.md`.

Bytes: 0. hook.js 259,890; hook-plugins.js 19,866; hook-agents.js 29,972; prehook.js 3,714.

