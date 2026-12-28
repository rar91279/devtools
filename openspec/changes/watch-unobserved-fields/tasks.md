## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: field of a component and a service, nothing created by reading or selecting, marks before, during and after, frozen holder, getter, both versions, agent with and without the switch.
- [x] 1.3 The observer on click. Measure.
- [x] 1.4 Marks and dotted name count foreign listeners only.
- [x] 1.5 The tooltip with the reason.
- [x] 1.6 Update or add the e2e spec, do not run it.
- [x] 1.7 Docs in sync: `console.adoc`, `components.adoc`, `services.adoc`, `agent-tools.adoc`, `troubleshooting.adoc`.
- [x] 1.8 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] both fixtures: `internalNote` of `order-form` logs its changes and stays "not observed".
- [ ] 2.2 [manual] a field of a service in your own app.

## Results

Verified first:

1. True: our own listener made the mark go away, also without this change. Following a component whose observers have no reader left was enough. Our listeners are now counted per observer and left out. No list of observers the hook made is needed: without a foreign listener a field is not observed, whoever made the observer.
2. True, solved by the same count: selecting the component again follows the new observer, and the mark stays.
3. Aurelia 2: `IObserverLocator` from the container. Aurelia 1: the created instance in the container that has `getArrayObserver`. Dirty checking cannot come up, because only plain own data fields are asked for. For an object without a prototype Aurelia 1 gives an observer that reports nothing; it is not stored, so the click answers "is not observed yet".
4. Inherited accessors, accessors on the object, read-only and frozen, sealed or not extensible holders get no observer. One case more: on Aurelia 2 the observer makes a field enumerable, so a field that is not enumerable is left alone.

Decided while building:

- The flag is a fourth argument, `create`. The panel always sends it, because only a click, W, B or Retry call the debug host. The restore in the devtools page does not send it.
- The hook sends `watchReason` as `getter` or `fixed`; the words are in `src/shared/observe-text.ts`. As texts in the hook they cost 220 bytes more.
- A getter in Computed that nothing observes has no "Not observed" mark, on purpose. Its title gives the reason instead ("total is a getter that nothing observes. …"), as in Services and on nested rows.
- A parent on a nested path gets no observer. When nothing observes it, the watch does not notice that it is replaced, as before.
- The hint of the setting "Let AI agents change the app" in Settings does not name this case, because no visible text was asked for. The guide does.

Agents: with the setting on they can watch such a field; without it the answer names the setting. A frozen value or a getter keeps the answer of before.

Bytes: `hook.js` 259,527 (545 more, planned 352: the count of listeners on Aurelia 1 and the answer for agents), `hook-plugins.js` 19,866 (8 more), `hook-agents.js` 29,972, `prehook.js` 3,714. 473 bytes are left for items 22 to 24.

No browser was started; the e2e spec `watch-unobserved-fields-devtools` is written and not run.
