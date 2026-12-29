## Context

Each step of a pipeline notes that it was reached (round 101). With `canDeactivate` in the pipeline its index is 1. The router's own way (`findDeactivatable`): the page of each viewport with the strategy `replace` or `invoke-lifecycle`; for `replace` also all pages of its child router's current instruction, else the plan of the child instruction.

Contracts: `architecture.md` section 4. `guard` in `RouterNavigationEvent` stays.

The prototype ran against aurelia-router 1.7.1 of the fixture: one page, a second try after a refusal, only the child asks, a change inside the child router, the same page with another parameter, a `canDeactivate` that says yes before a `canActivate` that says no: each names the right one. A parent and a child that both ask: nobody. An error: nobody.

## Verify first

1. Repeat these cases in `tests/hook-v1-guard.spec.ts`. The case "names nobody for a canDeactivate" there turns round.
2. `createPipeline(false)` leaves the step out; then index 1 is another step.
3. A page without a class of its own gives no name, as for the others.
4. A `canDeactivate` that returns a redirect.
5. A `canDeactivate` that opens a dialog and answers later: the plan is read when the step begins, not when it ends.
6. That `cancel-text.ts` and the Timeline row need no change, and that no page is kept alive.

## Decisions

- The walk is a copy of the router's own rule, also for a page that has `canDeactivate` on its prototype chain.
- A name only when it is the only one: the rule of round 101 stays.

## Risks

- A wrong name is worse than none.
