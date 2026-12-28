## Context

`showWarningsNote` in `problems-tab.ts` is true only in the view "warning".

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. A package mismatch or an unregistered element: do they count as warnings here? "No warning is listed" means the warnings of the chip.
2. That the line keeps its button to the Timeline.

## Decisions

- The same line and button as in Warnings, once in the template.
- When the filter has text, the line stays away: it would read as an answer to the filter.
- When a warning is the only problem, the tab is still not there. Catching warnings always needs hook bytes and moves the place in the Console to our extension.

## Risks

- One line more below a short list. It goes as soon as the Timeline records.
