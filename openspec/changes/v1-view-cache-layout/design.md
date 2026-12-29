## Context

aurelia-templating-router pushes the page into `layoutView.children`. The old page is unbound but stays. `v1Places` takes the first routed child of the layout, which is the old page.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Reproduce with `aurelia-templating-router`: a cached layout, two routes, then the first again. The old page is in `children` with `isBound === false`.
2. Views in the unit tests and in other places can lack `isBound`: only `false` counts as gone.
3. `walkV1` while a page is being swapped: is the new page bound before the tree is read? If not, it is missing for one read only.
4. After going back the same page can be in `children` twice.

## Decisions

- The rule stands in `walkV1`, for routed views only. `v1Views` stays, because the leak check has to see that Aurelia still holds the old page.
- `v1Places` takes the last routed child; when the test shows that the last one can be unbound, it takes the bound one.

## Risks

- The leak check must go on counting the old page as held by Aurelia, not as leaked. Test it.
