## Context

`toJson(value, secret)` already hides while it writes and cuts afterwards; both callers leave `secret` out. The hook holds the pattern of the setting (`agent.hideKeys()`), as the item texts and the updates use it.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Reproduce both gaps in `tests/hide-secrets` with a cut text, then through `json(seq)` and `copyValueForId`.
2. Does the hook hold the pattern when the agent tools are off, and after a reload? If it can be missing, the panel hides as today; write down when.
3. `copyValueForId` has other callers? A name search needs none of the hidden values.
4. A plain value sent on a hidden channel is hidden by `hideInMessage` in the panel; that stays.

## Decisions

- No new argument of a hook call: the hook uses the pattern it has.
- `hideInJson` stays as the second net. Its `shortcut:` comment then names only a hook of an older version.

## Risks

- A regular expression of the user runs on every key of a large payload. The panel does that today too.
