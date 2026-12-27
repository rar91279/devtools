## Context

`button-keys.ts` finds a button by `aria-keyshortcuts`; Pause has none. Dividers of panes reset with Enter, dividers of columns with Home. Scope chain turns copy off (`copyable.bind="false"`).

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Go through every row of `SHORTCUTS` with a test of the real handler; name the three wrong ones in Results.
2. Find the five buttons whose `aria-label` lacks their visible text.
3. Whether Log to console can address a value in the scope chain with what the hook offers today. If it needs hook bytes, build Copy alone and write the rest into the backlog.
4. Whether Copy of a scope value respects Hide values.

## Decisions

- Enter resets, Home is the smallest size: that is what pane dividers do and what a separator does by the ARIA pattern. ASK USER 2.
- Scope chain stays read-only: no edit, no watch.
- No shortcut that is not in this list.

## Risks

- Ctrl+E in Messaging acts on the shown view only: Pause belongs to Messages.
