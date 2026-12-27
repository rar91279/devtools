## Context
The tree data has name, kind and host tag of an attribute. The three Hide settings already leave rows out, move their children up and show "The selected component is hidden by a tree setting." with "Show it".

## Verify first
- That `href` and `load` on Aurelia 2 come only from the router; what a row looks like when an app has its own attribute of that name. Without extra data the name decides.
- `href` and `load` are also a component's possible names: only the kind custom attribute counts.
- Selecting such an attribute by the picker, from the Elements selection, a problem or an update: no note may speak of a setting that is not there.

## Decisions
- Left out while no search asks for them: a search or qualifier that matches one shows it, as for the other rows; so does selecting it.
- No setting. `if`, `repeat`, `promise` and the app's own attributes stay.
- The rows go in the panel, not in the hook, so agents and Ctrl+K are not touched. An agent's tree keeps them: it reads ids, and a link can be the answer.
- "N attributes" counts what is listed, and goes at 0.

## Answers to "Verify first"
Read in code, not driven in a browser.
- On Aurelia 2 the router registers exactly `load` and `href`, on Aurelia 1 `route-href`. The tree data hold only the name, so an app's own attribute of that name is left out too. The names go by the Aurelia version of the frame: `load` on Aurelia 1 is the app's own.
- Only the kind custom attribute counts; an element named `load` stays.
- A selected one is listed, wherever the selection comes from. The note about a tree setting comes only when "Hide custom attributes" is on and really hides it; "Show it" then lists the row.

## Decisions made while building
- While a search or "Still activating" runs, the rows are in the tree like all others and the search decides. An unknown word such as `is:foo` is no search.
- The status bar does not follow the search, as before. "Only listed rows" also means that rows hidden by a tree setting no longer count, so the Overview's Components tile, which counts the app, can be higher.
- The announcement "Tree updated, N components." still counts the app's elements; a tree setting alone is no change of the page.
- The row of a selected router attribute comes only after the selection. `TreeView` therefore opens the parents and sets the focus when a row that was asked for arrives with the next nodes.
- Selecting any other row does not rebuild the tree; a unit test counts it.

## Results
The page scripts did not change: hook.js 257,939, hook-plugins.js 18,705, hook-agents.js 29,980, prehook.js 3,714 bytes.
