## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the unit scenarios with the real decorators of both fixtures.
- [x] 1.3 The read.
- [x] 1.4 An `@observable` field in a form of each fixture.
- [x] 1.5 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.6 Docs in sync: the Validation page, if it names the limit; one line in `CHANGELOG.md`.
- [x] 1.7 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.8 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] both fixtures: the e2e scenario.

## Results

Verify first:

1. True, and worse than planned. The old read called `getObserver()` without the object. For `@observable` on a field of Aurelia 2 that throws, so one such error made the whole Validation tab fail. The class form gave an empty cell. Now `$observers[name]` is read, and neither the getter nor `getObserver` is called.
2. Not enough: `@computed` of Aurelia 2 also has `getObserver` on the prototype, and its observer has no `$get`; reading it runs the getter. Both observers of a getter have the public method `handleChange`, a notifier and a setter observer do not, so that is the test.
3. True. `isV1Observable` in `v1.ts` is the one rule; `observableNames` uses it too. While a view observes the property, `_name` is itself an accessor, and its value is on the observer.
4. Yes: Updates now also knows the first old value of an `@observable`, of a property that Aurelia 1 observes, and of a default on the prototype. The value is what the target holds before the write; tested. So the read stays in `resultOf`.
5. True; the panel hides by the name of the property, which did not change.

Built:

- `resultOf` in `updates.ts` walks to the accessor and reads what Aurelia stored. It covers the observer of Aurelia 1 too, so `validation.ts` lost its own fallback, and a path such as `address.city` works with it.
- `name` of `forms-page` (Aurelia 2, on the field) and of `plugin-demo` (Aurelia 1, on the class) is `@observable`.

Bytes: `hook.js` 259,881 (+161, planned +186; 119 left), `hook-plugins.js` 19,951 (-43, 49 left), `hook-agents.js` 29,953, `prehook.js` 3,702.

E2E, changed and not run: "lists the error of a field the user leaves empty ... also of an @observable field" in `plugins-devtools.spec.ts`, and "v1 fixture plugins" in `aurelia1-devtools.spec.ts`. Rebuild both fixtures first.

The Validation page needed no change: it names only a getter of the app as the limit.

QA: the value is shown on both fixtures and read without a getter. The tab itself still runs a getter that is an own property of a view-model when it looks for controllers; that is older and stands in the backlog, "Found by the QA of round 101".
