## Context

The rows centre their children, so a smaller font sits higher. Round 98 measured 1.3 px and left it open. Hidden buttons stretch rows with an event from 20 to 24 px.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. How trees and lists do it (round 98, `one-list-look`), and use the same rule.
2. Which rows mix font sizes: bindables, properties, bindings, computed, dependency injection, template.

## Decisions

- `align-items: baseline` or the shared rule of the lists; no offsets in px.
- Buttons and icons stay centred. The row height does not depend on hidden buttons.

## Risks

- A baseline changes with an open editor, a badge or an icon in the row: look at each.
- Unit tests cannot measure; the numbers come from the QA.
