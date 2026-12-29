## Context

The cause of a Timeline row carries only `label` and `rowId` (`causes.start(label, row.id)` in `src/hook/timeline.ts`); `event` and the component are on the causes of updates, actions and messages only. So the panel takes the words from the row the cause points to: its `detail.handler`, `componentId` and `componentName`.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. The causing row of a publish and of a navigation has no handler: `label` stays.
2. What the hook sends as `expression` for an attribute interpolation with one, two and three parts.
3. That the number of the tree row is in the panel for a selected component whose section is closed.

## Decisions

- A cause whose row left the buffer keeps "Caused by click button.save (no longer in the Timeline)".
- `causeText` gets a cause made from the row: `event` = `click → <handler>`. No second copy of the words.
- Copy and saved files stay as they are; the words are made when shown, so loaded files get them too.
- The names of an interpolation are read from the expression text: plain names and paths; anything else shows the text of today.
- The parent of a cause keeps its label.

## Risks

- A handler cut at its longest length: the words end with the cut text, as in Messaging.
