## Context
The tools answer from the hook with `hideInJson(toJson())`. `getRecentUpdates` (`install.ts:620`) and `getDataFlow` (`install.ts:1023`) exist. architecture.md section 4: no contract changes, no new `types.ts` type; parameters stay scalars as "Tool discovery" asks.

## Verify first
- Red tests with a hidden key at the start, in the middle and at the end of a path, inside an array and a Map, and in the notes of a repeat hop: a `key "…"` note can hold a secret.
- Measure `build/hook.js`; stop and report over 1,500 bytes. The round's hook items together stay under 260,000.

## Decisions
- `path` is split at dots; numbers index arrays and Sets, text keys index Maps. A path with a hidden key anywhere gives an error that names no value.
- The read stops at 20,000 characters: `truncated: true` and the `keys` of the value, so the agent can go deeper.
- `depth` 0 is the root alone. A node with children left out has `more: <n>`.
- `updates` and `reactivity` need an id. A value is hidden when a word of its expression, target or property matches the pattern.
- Getters on the path run as the inspector runs them; a throwing getter gives its error text.

## As built
- `updates` says `trackUpdates` instead of adding a note.
- Steps and keys starting with `$` or `_`, and anything inside an element, are left out: observers and bindings hold a hidden value under names such as `_value`.
- The hook gets the pattern for `getDataFlow`, because only it knows the property a `repeat` is keyed by. The panel's rows are unchanged.
- `toJson` stops after 20,000 characters, so a huge object is never read whole; a value under the limit is never shortened without `truncated`.
- The first build measured +2,496 bytes. A shared `tool()` helper, one walk for owners and roots and one list of areas brought it to +1,468 (`hook.js` 258,924; 258,957 after the review fix that keeps Symbol map keys), so the areas are now listed with the ones that need an id last.
- Known limit: a hidden value that the app itself stores under another name is not recognized, as in the other tools.

## Noise review
No UI.

## Risks
Descriptions must stay within 200 characters; the parameter descriptions carry the detail.
