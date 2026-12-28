## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first, one per point of What Changes.
- [x] 1.3 The keys and names.
- [x] 1.4 The table, with `tests/shortcuts.spec.ts` and the Antora page.
- [x] 1.5 Update or add the e2e spec, do not run it.
- [x] 1.6 Docs in sync: `shortcuts.adoc`, `messaging.adoc`, `store.adoc`.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] both fixtures: Ctrl+E in Messaging and Store, Alt+L on a scope value.

## Results

Verify first:

1. The three wrong places of the table, read against the handlers and now tested against the templates in `tests/shortcuts.spec.ts`:
   - Alt+Enter "Any tree": only Components, Messaging and Router open a row; the trees of Resources and Services do nothing. Problems and the subscribers in Messaging do, and were missing.
   - Ctrl+Enter "Store editor": it also publishes in Messaging.
   - Ctrl+F: the Elements pane was missing, because the key did not work there.
2. The audit did not name its five buttons. Ten had a name without their visible words: "Show it", "Check match", "Still activating", "Log to console" in Evaluate, "Pin in log", and "Show in Router", "Validation", "Profiler", "Timeline" (Profiler and Store), whose words were split by a name. All follow the form of "Select in Components: counter".
3. No hook byte is needed. The hook already keeps the values behind the shown rows by their debug id on the page (`__AURELIA_DEVTOOLS_DEBUG_LOOKUP__`), so `SidebarDebugHost.logValue` logs the live value from there. When another surface has read the same scope since, the page has dropped these rows: a simple value is then logged as shown, an object says "no longer exists".
4. Copy uses `copyText` with the Hide values pattern, as on every value. Log to console writes the real value into the user's own Console, as on every value.

Decisions while building:

- Home and End in "More tabs" came with 99/7; here only the requirement is brought in line.
- The divider of two panes already had Enter and Home, so only the column edges changed.

Bytes: `hook.js` 258,936, `hook-plugins.js` 19,856, `hook-agents.js` 29,998, `prehook.js` 3,714; all unchanged.
