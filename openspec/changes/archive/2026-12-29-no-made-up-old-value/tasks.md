## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the scenarios on both versions.
- [x] 1.3 The rule in `valuesOf` and `heldBefore`.
- [x] 1.4 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.5 Docs in sync: one line in `CHANGELOG.md`.
- [x] 1.6 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] both fixtures: clear a number field while updates are tracked; no "NaN → NaN".

## Results

Verify first:

1. Both reproduced, "NaN → NaN" also with the real binding of Aurelia 2 (`value-as-number.bind`), "(gone)" also in the `update-counts` push.
2. True: `Binding.call` compares with `!==`, so each flush writes `NaN` again.
3. True, that test is unchanged.
4. `includes()` is used in place of `Object.is`: it finds `NaN` and takes `0` and `-0` as one.

Other than the design:

- The method is called `changeOf`; `valuesOf` is the short name of `Object.values` since 101/1. The rule stands there alone, `heldBefore` is unchanged.
- A text in the page that reads like the new value is left out too: "NaN" before `NaN`, "true" before `true`.
- The same list written again, as after a `push`, has no old value now; before it read "Array(3) → Array(3)". Two different lists stay.
- Two long texts that only differ behind the 200th character count as the same, because the hook keeps no more of them. Before, both read the same.

| File | Before | After | Left |
|---|---|---|---|
| `hook.js` | 258,831 | 258,919 (+88, planned +43) | 1,081 |
| `hook-plugins.js` | 19,994 | 19,994 | 6 |
| `hook-agents.js` | 29,953 | 29,953 | 47 |
| `prehook.js` | 3,702 | 3,702 | 394 |

- Fixtures: `/number?number` in both, a number field bound through `valueAsNumber`.
- The e2e test "a cleared number field has no old value" in `update-highlighting.spec.ts` is written for both fixtures, not run.
