## Context
Checked at HEAD: `messaging-tab.html` has `Log payload`, `Copy as JSON` and `Exclude this message` as buttons; the Timeline has Save and Load as buttons and, in a narrow pane, already in a menu. "Actions shown in pairs and on hover" names only Internals rows and stack frames.

## Verify first
- List every row with a visible Sources, Editor or Elements button before changing it; the audit read them in code.
- Whether an icon that shows on hover keeps its place while hidden, so that the text beside it does not jump.

## Decisions
- Hidden buttons stay reachable by Tab from the focused row, as Copy is.
- Subscribers and Errors keep words on the buttons of their detail pane; only rows get icons.
- The key in the title of Select in Components comes with item 17; this item puts in the key the tab has today.
- The leak check keeps its `Log to console` with words: it is the main action of its row.

## Risks
- Many unit tests and guide pages name these buttons; change them in the same commit.

## Results
Filled in by the developer: the answers to "Verify first", the bytes of the four page scripts, and what was left out.
