## Context

`eventWrapper` in `timeline.ts` has the owner and sees the error pass, on both versions. `errors.record` runs later, from the `error` event of the window. `resultOf` in `updates.ts` reads a target without a getter; `lastValues` has no entry before the first write. On Aurelia 1 `describeTarget` finds no `$controller` on the view-model of the child.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Is the owner known without a recording? The wrapper reads it while causes are followed, so while DevTools is open.
2. An error that passes two handlers: the inner one is named.
3. An async handler: its rejection does not pass the wrapper. It stays without a component; say so in the guide.
4. Text nodes hold a string: the old value of `${n}` is "3" while the new one is the number 1. Both must read alike.
5. `v1-bindings.ts` visits the child's controller where it adds the binding of an attribute, so it can keep the name.

## Decisions

- 1: the wrapper hands error and owner over; the error log uses it when the same error arrives without a component. Only the last one is kept, so nothing piles up.
- 2: read before the write, only when the binding has no older value. A custom element of the page and a getter give none, as `resultOf` says. When the new value is no string, the text of a text node is shown without quotes.
- 3: the holder in `v1-bindings.ts` keeps the name of the child.
- Agents read the same rows, so they get 1 to 3 without a byte of their own.
- Nothing is shown when it is not sure.

## Risks

- 2 runs before every first write while updates are tracked: measure 1,000 bindings.
