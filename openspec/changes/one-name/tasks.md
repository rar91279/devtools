## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first for the names.
- [x] 1.3 The names, tab by tab.
- [x] 1.4 Update or add the e2e spec, do not run it.
- [x] 1.5 Docs in sync: `messaging.adoc`, `timeline.adoc`, `profiler.adoc`, `resources.adoc`, `store.adoc`, `validation.adoc`.
- [x] 1.6 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] `?twoApps` on both fixtures: the same name in switcher and Messaging.

## Results

- **Same root name twice:** the switcher shows the same name for both and tells them apart by "1 of 2" once picked. Messaging uses that name for both rows.
- **When the names are read:** with two or more apps, after the app list is read, when Messaging opens and when the switcher menu opens. Until then, and when the tree cannot be read, Messaging says "App <n>".
- **"Root container (app 2)"** in Services stays; it comes from the hook.
- **Dot:** a hop of a component whose text is a path. A template controller (`if · open`) and an expression that is no path (a literal, a call, a converter, a text with `${}`) keep " · ", because "if.open" would read as a property. The agent tools give the same text, since they use the same function.
- **Close in the Profiler:** "Close this profile and show the recorded one", "… and show <file>" when a measured startup covers a file, or "Close this profile. Nothing is recorded."
- **Close** in the Timeline has the icon of Close too. "Close profile" on a page without an app stays, because it leaves the Profiler.
- **Left as they are:** `Services › <name>` and `Store <name> › <path>` in the Console, and "inside if open › repeat …" in the graph: none of them is a property of a component.
- **Bytes:** `hook.js` 258,936, `hook-plugins.js` 19,856, `hook-agents.js` 29,973 (the dot alone went over the bar; `joined` in `src/shared/notation.ts` and `moreThan` in `src/hook-agents/answer.ts` replace repeated code), `prehook.js` 3,714.
