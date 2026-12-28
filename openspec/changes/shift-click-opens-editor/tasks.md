## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: with and without Shift, both surfaces, no file.
- [x] 1.3 Hook, host, shell and both strips. Measure.
- [x] 1.4 Update or add the e2e spec, do not run it.
- [x] 1.5 Docs in sync: `picker.adoc`, `open-in-editor.adoc`, `shortcuts.adoc`.
- [x] 1.6 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] both fixtures: Shift+click selects the component and one editor link is asked for (launch stubbed).
- [ ] 2.2 [manual] in your own Chrome with your editor.

## Results

Verified first:

1. The pick reaches both surfaces: true. The debug host hands Shift on only while its own picker is on, and the first pick ends that, so the editor opens once.
2. Without a project folder: the same method as the Editor button runs, so Settings opens at the missing field.
3. The pull must keep the Shift: not true, dropped. `pullPicked` only runs when the hook has no `setStreaming`, so only for a hook older than `shift`. A streaming hook is never pulled. `getPickedComponentId()` still returns the id only.
4. Selection of text or a new window: the catcher prevents `mousedown` and the click already, a test holds it.

Decided while building:

- The editor opens after the component is selected and shown, so the message of the button stands in its inspector.
- Right after a pick the inspector still has the definition of the component before. On Aurelia 1 that one may have no class, which switches the button off, so the pick does not ask it. A picked component without a class gives the message instead of nothing.
- A reload before the selection drops the request, because the page counts ids from 1 again.
- A pick with an iframe selected took the component of the top page with the same id, so Shift would have opened a wrong file. The panel adds the frame now, also for the row under the pointer.
- On Aurelia 2 a pick on markup inside an `if` or `repeat` selects that template controller, whose class is Aurelia's own. For the pick only, the panel side looks up the nearest component around it in the tree and opens that one. The Editor button itself is unchanged. No bytes in the hook.
- `Shift+click` has a row in the list of keyboard shortcuts.
- Agents get nothing new.

Bytes: `hook.js` 259,882 of 260,000, 17 more; 118 are left. `hook-plugins.js` 19,866, `hook-agents.js` 29,972, `prehook.js` 3,714, all unchanged.

No browser was started; the e2e specs are written and not run.
