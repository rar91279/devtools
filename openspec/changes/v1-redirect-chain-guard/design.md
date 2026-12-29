## Context

`outcomes` holds one list per router for all pipelines since the start, so with more than one entry nobody can be named. A pipeline's `run` gives a result object, and `resolveInstruction` publishes the event with that very object, also when it came from an inner navigation (`finalResult || innerResult || result`).

Contracts: `architecture.md` section 4. Nothing new in `types.ts`.

The prototype wraps `pipeline.run`: a result with a redirect sets the guard for the router, another stopped result keeps its guard by the result object in a WeakMap. The event of a redirect reads the first, the one of a cancel the second. All cases of the delta passed with the real router.

## Verify first

1. Repeat the cases in `tests/hook-v1-guard.spec.ts`; the cases "names nobody when a redirect route led to the page with the guard", "when two guards redirected" and the first half of "whose guard, or a later step" turn round.
2. A guard that calls `router.navigate` itself and returns false, with and without a `postRender` step.
3. A child router: its pipeline belongs to the provider of the child or of the parent?
4. A pipeline whose `run` rejects.
5. The two cases with a fake pipeline in `tests/hook-router.spec.ts` call the steps and not `run`; make the fake like the router, do not add a second way for it.
6. The sentence of the Router tab after a chain: "redirected to orders by canActivate of InvoiceList" is true, because that guard sent it to orders.

## Decisions

- The list of round 101 goes; the two maps replace it.
- The step slot after the page came (`postRender`) needs no rule of its own any more, because the result tells.

## Risks

- `pipeline.run` is one more method of the router that the hook wraps, on an object that lives for one navigation.
