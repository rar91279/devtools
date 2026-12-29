## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: Alt+Enter on an older row, the current row, without time travel, held down; click, Enter and double-click send nothing; a file fills the box; `[hidden]` turns Apply and Ctrl+Enter off; both shortcut lines.
- [x] 1.3 The file button and the check for `[hidden]`.
- [x] 1.4 The key, the tooltip and the line in the list.
- [x] 1.5 The tooltip of `Pin in log`.
- [x] 1.6 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.7 Docs in sync: `store.adoc`, `shortcuts.adoc`; one line in `CHANGELOG.md`.
- [x] 1.8 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] both fixtures: export a state, open the file, Apply; Alt+Enter on an older row changes the page, a double-click does not.

## Results

Built. Points of `design.md`:

- **File:** Timeline and Profiler use a hidden file input, a limit of 20 MB and "This file is larger than 20 MB."; the Store uses the same input, limit and sentence. After opening, the focus is in the field.
- **`[hidden]`:** only a JSON string that is exactly `[hidden]` counts, not a key or a part of a text. A text that is no JSON gets its message at Apply, as before.
- **Held Alt+Enter:** the shared handler now opens once per key press, in every list that uses it, not only in the Store.

Decided while building:

- Apply is `aria-disabled`, so the keyboard still reaches it; its tooltip and the line above it give the reason.
- The button `Jump to state` has no `aria-keyshortcuts`: the key works on the list only.
- The app's own state can hold the text `[hidden]` as a value; Apply is off then too.

Bytes: 0. hook.js 259,890; hook-plugins.js 19,866; hook-agents.js 29,972; prehook.js 3,714.

