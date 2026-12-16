## Why

The user asked for a UI consistency QA report (`qa-ui-51.md`, 21 findings) and a hands-on UX report (`ux-51.md`, 24 findings) in round 51. The Project Owner decided per finding (backlog "## Round 51", "UI and UX reports"): include what a user sees and what is cheap, prefer removing or simplifying, send the rest to the backlog with one reason each.

## What Changes

- Object rows stay expandable after returning to the panel: the property snapshot read when a surface is shown again keeps each row's own type instead of typing an object's preview text as a string (UX 1).
- The header More actions menu behaves like the row menu: focus moves to its first visible item, arrow keys, Home and End move, Escape closes it without reaching the DevTools drawer, focus leaving it closes it (UX 4).
- An Open in editor hand-over with no answer back ("Sent … If nothing opens …", "The path is copied.") shows under the inspector header for 6 s, not only to screen readers (UX 3).
- The Router tab forgets the picked route, the Navigate text, the last result and the history when the inspected tab moves to a page of another origin; a reload of the same app keeps them (UX 2).
- Layout: in-text buttons sit on the middle of the line and never wrap their label (QA 1, QA 4); the inspector header folds its actions into More actions below 320 px and the kind shrinks before the name (QA 2); property names keep their width (max 60 %) before the value gives way (UX 16); the Messaging filter keeps room for its placeholder (QA 3); the Timeline recording dot sits in the tab's padding (UX 17); plugin actions use the run icon (QA 6, UX 18); the Services Created mark is plain text (UX 23); every pressed chip shows the check mark, the creation flame graph kind buttons become chips (QA 10); detail captions are no longer upper case (QA 8, minimum).
- Wording: "Reveal in Elements" everywhere (QA 18), Refresh tooltip "Read <things> again from the page" (QA 19), Messaging "Copy as JSON" (QA 17), "1 · 2 published" (QA 20), Router header label "Path" (UX 20), Timeline Docs link icon (QA 21), and the message log says "Only Aurelia's own messages so far. Check Include Aurelia's own messages to see them." instead of `No messages match "".` (UX 6, first half).

## Capabilities

### Modified Capabilities
- `component-inspector`: snapshot row types, More actions keys, editor hand-over note, 320 px header breakpoint.
- `panel-router-tab`: another app's state is forgotten.
- `messaging-tab`: empty-filter text.
- `ui-states`: Refresh tooltip wording.

## Impact

`src/hook/install.ts` (getPropertySnapshot), `src/sidebar/components/inspector-view.*`, `property-list.ts` (shared menu keys), `src/panel/tabs/router-tab.ts`, `messaging-tab.*`, shared CSS. Aurelia 1 and 2. No new dependency, permission or pre-hook byte.
