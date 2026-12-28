## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: thrown in a handler of a child, passed on, thrown twice, a string thrown; first write of text, attribute, bindable, getter (never called), checkbox; Aurelia 1 child, element, text.
- [x] 1.3 Answer 1, then measure.
- [x] 1.4 Answer 2, then measure.
- [x] 1.5 Answer 3, then measure.
- [x] 1.6 Rows that do not fit go to the backlog; close the others.
- [x] 1.7 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.8 Docs in sync: `problems.adoc`, `timeline.adoc`, `components.adoc`; one line in `CHANGELOG.md`.
- [x] 1.9 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] both fixtures: a throwing click names its component in Problems and Timeline; the first update after Track updates shows old and new; Aurelia 1 names the child.

## Results

| Step | `hook.js` | Cost |
|---|---|---|
| before | 259,775 | |
| 1, the component of an error | 259,889 | +114 |
| `guarded` for 15 more reads in `resources.ts`, `message-log.ts`, `timeline.ts`, `store.ts`, `router.ts`, `messaging.ts` | 259,536 | -353 |
| 2, the old value of the first update | 259,943 | +407 |
| 3, the child on Aurelia 1 | 259,969, 31 left | +26 |
| review: no old value where the target already holds the new one | 259,990, 10 left | +21 |

- `hook-plugins.js` 19,967, `hook-agents.js` 29,987 and `prehook.js` 3,714 did not change.
- All three answers fit. The second costs far more than the 29 bytes of the plan, because the plain read is wrong in several places, see below.

Verify first:
1. True: `timeline.causes(true)` runs from the start of the hook until DevTools closes, so the owner is known without a recording.
2. True. Aurelia 2 catches the error in `handleEvent`, sends `au-event-error` and throws it again unless the app prevents that event; then nothing is reported and nothing is named.
3. True, written into the guide.
4. True. An empty text gives no old value when no text is written, because it can stand for null, undefined, an empty text or a node.
5. True.

Found for 2, each with a unit test:
- The attribute of an element can be older than its property (`value`, `disabled`), so a write of a value reads the property first.
- An old value of another kind says nothing, such as `checked` of a radio button bound to a text, or the style object; it is left out.
- A binding of one class, style or attribute names no property of the element, and `hidden.class` would read the wrong one; it is left out (backlog).
- After typing or ticking a box the target of a two-way binding already holds what Aurelia 2 writes back, so there is no old value to read. The same for a `select` with objects as values: its text says nothing about the object before.
- An Aurelia 1 interpolation has text around its value in the page, so the text its binding keeps is used.
- An Aurelia 1 bindable is a getter on the prototype; its value is taken from Aurelia's own observer.

Cost of 2 for 1,000 bindings, text and input mixed, in happy-dom: 0.29 ms for the first writes, 0.14 ms for the next ones. Not measured in Chrome.
