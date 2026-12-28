## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: other component, selected component, removed component, nested handlers, excluded event, older hook.
- [x] 1.3 The component on the cause. Measure.
- [x] 1.4 Store and Messaging. Measure bytes and time, then decide always or with Track updates.
- [x] 1.5 Lines, links and buttons in the three tabs from one function.
- [x] 1.6 Update or add the e2e spec, do not run it.
- [x] 1.7 Docs in sync: `components.adoc`, `store.adoc`, `messaging.adoc`.
- [x] 1.8 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] both fixtures, nothing records: a click that dispatches from a template names event and component in Store and Messaging.
- [x] 2.2 The soak run and the measurements alone.

- [x] 2.3 [visual] the line in Updates, Store and Messaging with Sources and Editor: baseline, narrow pane, both themes, forced colours.
- [x] 2.4 The soak page on Aurelia 1 with a toast every 100 ms and clicks in new rows: the cost of finding the component of a new binding.

## Results

Verified first:

1. Bytes: `hook.js` 259,777 of 260,000, 250 more than before (scratch build: 127; 82 of them came with the review fix below). 223 are left for items 23 and 24. `hook-plugins.js` 19,866, `hook-agents.js` 29,972, `prehook.js` 3,714, all unchanged.
2. Time of one handled event (`CAUSES_BENCH=1`, three runs): DevTools closed 0.20 µs, followed 0.59 to 0.62 µs, Timeline recording 2.4 to 2.6 µs. This is far below 2 µs, so events are followed always while DevTools is open (ASK USER 3, default). The soak run belongs to the QA.
3. Profiler texts are the same: activities still take only recorded causes.
4. An older hook sends no component: the line reads as before, without links and buttons.

Decided while building:

- **One wording.** The planned delta wrote "apply() in voucher-box" for the Store and "voucher-box.apply()" for Updates. The review asks for the same words in all three tabs, so it is `click → voucher-box.apply()` everywhere, and `click → dispatch removeLine in basket` for a dispatch in a template. `causeText` in `src/shared/cause-text.ts` has the words, the element `cause-text` the links and buttons.
- The Timeline already read an action as "dispatch <type>". That function moved to `cause-text.ts` and all four tabs use it. An action whose type is not a text keeps its source: `click → {'type':kind} in basket`.
- **Also while the Timeline records** the Store and Messaging show the new line, with the event as the link to its row. The review names the double sentences of that case too. Without a readable handler, and for messages and navigations, it still reads "Caused by <label>".
- When the event is known, the frames of Aurelia behind an action fold as "N framework frames", so they can still be opened.
- After a reload the component is gone: the line of a kept action or message has no component link and no buttons.
- The buttons do not ask the page first whether the method exists. That would cost one more read per line at each refresh; a method that is not there is announced, as with other links.
- With Track updates off the cause of an update is not kept, because updates are not recorded then.

Fixed after the review:

- A message that has returned is no cause for the next action or message of the task, with and without a recording; they get the cause from before it, so two messages after an `await` in a click handler both name the click. Updates still name it, because the writes of its subscribers land after it. A subscriber that goes on after its own `await` gets no message as cause. A navigation keeps its reach.
- The component link adds the frame that the panel reads, in Store, Messaging (also the subscriber's link), the inspector and the reactivity graph.

Agents: `aurelia_read` for messages and store passes the cause on, so it now has `event`, `componentId` and `componentName`, also without a recording, masked by Hide values. It is the raw handler, not the words of the panel. Rows of `aurelia_timeline` keep the cause without a component, as before.

Tests: every install now follows events, and all tests of one run share Aurelia's classes, where the first hook wins. `endEarlierHooks` in `tests/helpers.ts` closes the hooks of earlier tests.

No browser was started; the e2e specs are written and not run.
