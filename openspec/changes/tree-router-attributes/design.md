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
