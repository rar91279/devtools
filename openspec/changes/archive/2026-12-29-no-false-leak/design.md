## Context

`reachable` starts at the roots of Aurelia 2; `v1Roots` holds the open dialogs already. `dialogsOf` in `tree.ts` knows them for both. `finishLeaks` runs up to five rounds and then `queryObjects` together with the report, in one eval.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. The dialog part was only read in the code. Reproduce it with a double of the dialog service that `dialogsOf` reads; when it is no fault, close the row.
2. The part after a recording was seen on Linux in 2 of 5 runs. Does the Profiler hold something itself (spans, its last activity)? Look there first; a holder of ours has to go, not be waited for.
3. A weak reference that was read lives until the eval ends. So the full collection needs an eval of its own, and the round after it another.
4. With `LEAK_FINISH` as it is, `queryObjects` runs again; that is fine.
5. The time of one more collection on a page with 5,000 components.

## Decisions

- The same steps for the panel and for agents, in `leak-evals.ts`.
- No sentence "maybe false", no list that is left out. The guide keeps the advice to press Start again.
- Whether it helps on Linux can only be seen in the container; QA runs it there. If it does not help, the step goes away again and the row stays open with the numbers.

## Risks

- Hiding a real leak: impossible by this change, because only the garbage collector decides.
