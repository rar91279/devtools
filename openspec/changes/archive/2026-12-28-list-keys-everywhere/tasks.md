## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: Enter, Enter again, Esc, Esc inside an editor, arrows across two getters.
- [x] 1.3 Components, then the focus target in Timeline and Services, then Computed.
- [x] 1.4 Update or add the e2e spec, do not run it.
- [x] 1.5 Docs in sync: `shortcuts.adoc` only if a word changes.
- [x] 1.6 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] both fixtures: Enter and Esc in every tab with details.

## Results

- Verified: the missing keys in Components, the button that took the focus in Timeline and Services, and the arrows that stopped at each getter were each shown by a failing test first. All other tabs with a list already focused the pane. In the Profiler, Enter on an activity still goes to the selected row of its view, which is a list of its own with details.
- Only the details of Timeline and the inspector pane of Components had no `tabindex="-1"`.
- Esc in Components, Resources, Router and Messaging goes to the row with the tab stop when a search hides the selected row; before, the focus stayed in the details. A closed branch above the selected row opens.
- Ctrl+F and / on the focused inspector pane go to Filter properties, as anywhere else in the inspector.
- The arrows go on to the next list of the same section, so they also run across the attributes of Custom attributes; the requirement says so.
- Each getter keeps its own Tab stop, as before.
- The e2e specs were changed and not run.
- Bytes: hook.js 258,936, hook-plugins.js 19,856, hook-agents.js 29,998, prehook.js 3,714 (all unchanged).
