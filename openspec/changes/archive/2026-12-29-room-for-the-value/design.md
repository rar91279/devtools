## Context

The `split-pane` of Messaging has no `default-ratio`, so it starts at 0.35. The mode words are `.binding-mode` in `property-list.html`. One stylesheet serves both panes.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. How Timeline and Problems pass 0.6, and what Enter on the separator does.
2. Where the row tooltip lacks the word today: mode, `not bound`, `get`.
3. Which container the Sources pane has, and that the Elements pane keeps its words.

## Decisions

- A container query on the Sources pane; no viewport query.
- The words stay in the row's title and accessible name at every width.
- Messages and Subscribers share one split, so both start at 0.6.

## Risks

- Subscribers has a wide detail table; at 1,000 px it has 400 px. Check it, and stack as before below 720 px.
