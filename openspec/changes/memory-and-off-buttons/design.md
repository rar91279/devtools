## Context

Chips and "Framework" exist in Timeline, Services, Resources and Messaging. Problems has the sentence "Nothing to clear".

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. All `disabled.bind` in toolbars and heads: which of them has a title with a reason.
2. How the shared chip marks a kind that is not found.
3. A disabled button that is only `aria-disabled` must not run on click, Enter, Space or its shortcut.

## Decisions

- Chip "Framework" on means frames are shown. The first state stays the same: hidden.
- `aria-disabled="true"` with the reason in the title, only for buttons that have a reason. Buttons without one stay `disabled`.
- The title of Clear keeps its shortcut.

## Risks

- CSS that selects `:disabled` must also match `[aria-disabled="true"]`.
