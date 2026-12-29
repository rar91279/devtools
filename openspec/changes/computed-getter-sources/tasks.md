## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the four cases, both states, and the app's observer after the lookup.
- [x] 1.3 `memberSource`; measure.
- [x] 1.4 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.5 Docs in sync: one line in `CHANGELOG.md`; the known limits, if they name the gap.
- [x] 1.6 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] Aurelia 2 fixture: *Sources* on a `@computed` getter that no template reads opens the getter.

## Results

Built on 2026-12-29.

- Verify 1: `tests/hook-computed-source.spec.ts` uses the real decorator and locator. The throw is true. The wrapper is not: with `deps` Aurelia leaves the class accessor in place, so an observed getter threw as well, and with only `flush` the observed getter was already right.
- Verify 2: true. The observer made after the lookup is the app's own, tells its subscribers and stays the same after a second lookup. The view-model gets no key.
- Verify 3: true, tested with a plain getter and with `flush` only, before and after.
- Verify 4: `openMemberSource` and the Editor lookup run their real code texts against the hook; `watchSource` finds the getter too. The hover text uses the same lookup.
- Verify 5: the getter is found, not the setter.
- Verify 6: a function as dependency works. As an older decorator `@computed` does not exist: Aurelia throws for anything but a getter context.
- An accessor that makes its observer in another way gives the error text, never a throw.
- Bytes: `hook.js` 256,853 (+88, planned about +80, 3,147 left); `hook-plugins.js` 19,659, `hook-agents.js` 29,634, `prehook.js` 3,658, all unchanged.
- The Aurelia 2 fixture has two such getters now, `half` and `squared` of `number-page` (`/number?number`): rebuild it before the browser tests. The new test is in `member-sources-devtools`.
- No known limit in the guide named the gap. Found beside it: opening the Computed section runs an unobserved `@computed` getter, new row in the backlog.
