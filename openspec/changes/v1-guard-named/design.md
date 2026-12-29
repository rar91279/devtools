## Context

aurelia-router says only "canceled". A redirect arrives as the success of the first instruction. The instruction still has its `plan`: the pages that leave (`prevComponent`), the strategy and the pages that come. The order of the pipeline is fixed: plan, `canDeactivate`, load, `authorize`, `canActivate`, `preActivate`, swap. Most apps have an `authorize` step, also our fixture, so without knowing whether it passed no `canActivate` could ever be named.

Contracts: `architecture.md` section 4. New in `types.ts`: `guard?: string` in `RouterNavigationEvent`.

## Verify first

1. The mark: `createPipeline` of the pipeline provider is called after `router:navigation:processing` was published, so the hook can wrap it at the first start event. It puts one step behind the `authorize` steps that only notes the instruction and calls `next()`. Build it with the real router; the prototype was only built, never run.
2. The place of the mark: `createPipeline(false)` leaves the `canDeactivate` step out. When the steps of the provider are not the known ones, add nothing and name nobody.
3. A redirect of a redirect runs a second pipeline without a new start event; the provider is wrapped by then.
4. With aurelia-router itself: at the `canceled` event and at the late success the `plan` and `viewPortInstructions[…].component` are still there.
5. `component.viewModel` of the new page is set only after `canDeactivate` passed, so a page that is not loaded means a `canDeactivate` stopped it: no name.
6. A strategy `no-change` or `invoke-lifecycle`: which hooks run then?
7. Child routers: the child instruction hangs on the plan of the viewport (`plan[name].childNavigationInstruction`) and has a plan of its own.
8. Steps in `preActivate`, `preRender` and `postRender` can stop a navigation too: when there is one, name nobody after `authorize` passed.
9. A redirect to a route that redirects again.
10. A `canActivate` can load a class with a static or minified name: the class name is what the router tree shows already.
11. Whether the row of the Timeline keeps the field; the payload of a `navigation` row is the event.

## Decisions

- Only names go into the event, no values. The class name comes from `v1ComponentType` or the constructor, as in the route tree.
- The sentence is made in `cancel-text.ts`, for the panel; agents get the field.
- No new line, button or badge: the words stand where "cancelled" and "by a guard" stand.
- It is the only change of this item in an object of the app: one own method on the pipeline provider and one step in each pipeline. It stays when DevTools closes, as the other patches do; while nothing listens it costs one call for each navigation.
- If more than 850 bytes are needed, stop and write the item back into the backlog with its cost: a guess without the mark helps no app with an `authorize` step.

## Risks

- A wrong name is worse than none. Every case that is not proven gives none.
- The answer of a published panel: an unknown field is ignored.
