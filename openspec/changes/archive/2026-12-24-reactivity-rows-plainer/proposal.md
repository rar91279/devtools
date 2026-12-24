## Why
The user read the Reactivity rows of `user-card` in real Chrome (2026-12-24) and asked to join the two rows of a value read through a repeat, "app.users[1].email email.bind="user.email"", and what "div · text" and "h3 · text" are. Round 93 item 0b. Depends on: `reactivity-row-reasons`.

## What Changes
- A value read through a repeat over an array is one line with its path: "app · users[0].email". The `repeat.for` and the item number go to the tooltip and the accessible name.
- Elements of the component's own template read as written: `<div class="user-avatar"> text`, with a sentence in the tooltip.

Aurelia 1 and `virtual-repeat`: the same.

## Capabilities
### Modified Capabilities
- `reactivity-section`: one line through a repeat, page parts in plain words.
- `reactivity-inspection`: `index` on repeat hops, `mark` on element hops.

## Impact
`src/sidebar/flow-chains.ts`, `src/hook/reactivity.ts`, `src/shared/types.ts` (two optional fields), their tests, e2e specs, docs. 110 hook bytes. No new page call.
