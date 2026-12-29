## Context

`valueText` uses `resultOf`, which gives nothing for an accessor on a prototype. Aurelia 2 puts `getObserver` on its getter and stores the notifier in `$observers`; Aurelia 1 names `_name` in `dependencies` and stores the value there, not enumerable.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. The getter of Aurelia 2 makes its notifier when it is missing, so call neither the getter nor `getObserver`: read `$observers[name]` when it is there.
2. A `ComputedObserver` in `$observers` runs a getter of the app (`$get`). Only an accessor with `getObserver` on the prototype counts.
3. Aurelia 1: `observableNames` in `v1.ts` has the rule for the twin `_name`. Use one rule, not two.
4. `resultOf` also serves the first old value of an update. Is a bindable or a child property now known where it was not? Then test that value too; it must be right or absent.
5. Hide values: the cell of `password` stays `[hidden]`.

## Decisions

- The read goes into `resultOf`, so Validation and Updates say the same.
- Agents get no value, as before.

## Risks

- A wrong old value in Updates. If point 4 finds one, the read stays apart from `resultOf`.
