## Context
The condition behind `if` is the pattern: a field of the node, muted text, cut, in title and accessible name. Two differences: this text changes while the app runs, and it is searched.

## Verify first
- **Cost.** `TREE_MEASURE` at 1,000 and 5,000 repeated components against the commit before. More than 10 % slower at 5,000: read only the first text nodes, or only rows the panel shows. Round 95 set this limit.
- The key of Aurelia 2 (`key: id`, `key.bind`, an expression) and how to read the item's value without running a getter.
- When the tree is read again: a changed text alone changes no component, so the row can show an old one. Decide whether that is acceptable, and say it in the docs.
- Containerless items, text inside a child component, an `input`, a hidden element.

## Decisions
- Field `item` on the node, cut at 20 characters with "…": `user-card  John Doe`. Neither key nor text: nothing.
- The key wins when it is a text or a number; an object as key is skipped.
- Hide values: no text at all when the key's name is a hidden key, or when a property of the component whose name is hidden holds the text. The panel and the agent get the same field, so the hook decides it once.
- Page text is data: it stands in its own field, never in our advice or in an announcement of its own.
- When the bytes do not suffice, Aurelia 1 goes first, then the key; what is left out goes into the backlog.
