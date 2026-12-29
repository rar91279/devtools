## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: own field, observed field, bindable, getter (never called), object, hidden name, nested object of a rule; Aurelia 1 observer; agents get no value; older hook.
- [x] 1.3 Measure, then the helper and the row.
- [x] 1.4 The column and Hide values in the panel.
- [x] 1.5 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.6 Docs in sync: `validation.adoc`; one line in `CHANGELOG.md`.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] both fixtures: an empty required name shows `""`, a wrong e-mail its text; a password field shows `[hidden]`.

## Results

- Fits: `hook.js` 259,890 to 259,987 (13 left, R100/15 needs 8), `hook-plugins.js` 19,866 to 19,967, `hook-agents.js` 29,972 to 29,987, `prehook.js` 3,714.
- Verify 2: the observer of a property and of a bindable of Aurelia 1 has `currentValue`, a dirty-checked getter has none. The same `valueText` reads it from the observer.
- Verify 3: `validationChanged` compares the errors with their values, so another value refreshes the table within a second.
- A rule on a path (`address.city`) follows it; Aurelia 2 writes such property names.
- The preview of an object left out plain getters already, but ran the ones that Aurelia observes. `previewValue` leaves these out now, everywhere (7 bytes of the 97).
- Not run: the browser tests. They set a wrong e-mail and a password with `addError`, because the fixtures have only `name`.
