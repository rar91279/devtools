## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: a bundle with a map; a map that cannot be read; no app frame; one frame above the app frame; a frame without a place; `type: undefined`; one and two `pipedActions`; no change of the place while it loads.
- [x] 1.3 `firstAppSite` over `SourceSites`.
- [x] 1.4 Warning rows and their buttons.
- [x] 1.5 Folding rules in `stack-trace`.
- [x] 1.6 "Dispatched from" and "Published from" with a cause and no app frame.
- [x] 1.7 The payload in the Store.
- [x] 1.8 Close the row "The first frame of Dispatched from …" in the backlog.
- [x] 1.9 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.10 Docs in sync: `problems.adoc`, `timeline.adoc`, `store.adoc`; one line in `CHANGELOG.md`.
- [x] 1.11 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] v1 fixture: a warning names the line of the app and Sources opens it. Both: a dispatch in a template shows only the cause.

## Results

Built. Points of `design.md`:

- **Frames asked:** `firstAppSite` goes down the stack and asks for all frames of one file at once, so a bundle takes one round and its map is loaded once. Files below the first app frame and files with a framework URL are not asked for.
- **Folding later:** the rows are keyed by their frame, so the focus stays on the app frame while the lines above it fold (unit test). A framework frame that has the focus itself folds away, as before.
- **`pipedActions`:** aurelia-store builds the same action for `dispatch`, `dispatchify` and a pipe: `name` (`a->b`), all `params`, and one `pipedActions` entry per action. One entry repeats `name` and `params`. This version sends no `type`; the rule covers one that is there and undefined.

Decided while building:

- A place in a bundle whose map cannot be read, or does not hold the place, counts as yours, as for a script without a map: the file is shown without a line.
- Errors keep their place. The rule is for warnings only.
- In Store and Messaging the frames next to an event show once one of them is known to be yours, so no framework frame appears first and goes again.
- A framework frame with a native frame after it folds as two, also in the middle of a stack. One framework frame in a stack without an app frame stays plain.
- A warning that the filter hides asks for its place too, so the filter finds `app.js`.
- A loaded Timeline file keeps "Recorded at <bundle>": its page is not the inspected one.
- Three more requirements changed: "A shown line is a line of your file", "Published from", "Warnings chip and detail".

Agents: `aurelia_issues` keeps the place in the bundle, because the page has no source maps.

Bytes unchanged: hook.js 259,882; hook-plugins.js 19,866; hook-agents.js 29,972; prehook.js 3,714.
