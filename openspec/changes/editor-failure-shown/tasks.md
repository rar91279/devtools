## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: a failure in Timeline and in Problems; gone after the next click; hand-over gone after six seconds (fake timers); nothing for "Opened"; a tab without totals; Router shows one message only.
- [x] 1.3 The note in the shell, set by `EditorOpener`.
- [x] 1.4 The footer shows it, also when the tab has neither totals nor Refresh.
- [x] 1.5 Change the row "did not open the file" in the word table of `design-constraints.md`: "Could not open <file> in your editor: <reason>" is the frame, the sentence of the IDE the reason.
- [x] 1.6 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.7 Docs in sync: `open-in-editor.adoc`; one line in `CHANGELOG.md`.
- [x] 1.8 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] both fixtures: a wrong port, Editor in Timeline and in Problems, the sentence is visible and goes with the next click. The port belongs to no program; no real IDE is asked.

## Results

- Every Editor button and Shift+click of a stack frame goes through `EditorOpener.run()`. Only `src/devtools/link-handler.ts` does not: it answers a click on a link of DevTools, outside the panel, and falls back to Sources.
- Failures are `ok: false`; hand-overs are `ok: true` without "Opened " (custom scheme, or a JetBrains IDE without its file service). A click does not end a hand-over message, a new Editor click does.
- The footer was missing in the Profiler, in Memory without creations and in Settings. It now stands in the first two while there is a message; in Settings it stays away.
- An answer names the file only once it was found. Before that the sentence names the script of the stack frame, or the method, service, resource or component that was asked for.
- Inspector, reactivity graph and Router drop the note when they show the result themselves. A hand-over that they do not show (a method, a hook, a route) stands in the status bar.
- Added: below 600 px the message takes the place of the totals, else both are cut to a few letters.
- Left as it is: in the Elements pane an error row and the cause of an update have no line of their own and still only announce a failure.
- Bytes unchanged: hook.js 259,882; hook-plugins.js 19,866; hook-agents.js 29,972; prehook.js 3,714.
