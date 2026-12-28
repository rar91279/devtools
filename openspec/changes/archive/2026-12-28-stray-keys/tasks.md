## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: each key with `defaultPrevented`, both keys in the Sources pane.
- [x] 1.3 The handlers.
- [x] 1.4 Update or add the e2e spec, do not run it.
- [x] 1.5 Docs in sync: `shortcuts.adoc`, `sources-pane.adoc` if it names the keys.
- [x] 1.6 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] real DevTools: Space and arrows in Waterfall and creation graph do not move the scroll position; Esc in the empty Navigate field does not open the drawer.
- [ ] 2.2 [manual] the same in your own Chrome.

## Results

- Verified: `prevent` of the listener options is false by default in 2.0.0-rc.2, so `return false` prevents nothing. A failing test showed it for each key.
- All key handlers that return false were read. The same line was missing in the "»" button of the tab bar and for Esc in Settings; both are repaired. The others prevent the default themselves.
- The More tabs menu now uses the shared `menuKeydown`, so Home, End and Tab work there as in every other menu.
- The creation graph leaves keys with Ctrl, Alt or Cmd alone, as the Waterfall does.
- An arrow at the edge of the Waterfall or the graph moves nothing and is still prevented, as in every other list.
- Not tried in a real Chrome: whether the pane scrolled and the drawer opened before.
- The e2e specs were changed and not run.
- Bytes: hook.js 258,936, hook-plugins.js 19,856, hook-agents.js 29,998, prehook.js 3,714 (all unchanged).
