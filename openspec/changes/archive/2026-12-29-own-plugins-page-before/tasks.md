## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: own and built-in names; a link selects the plugin; `From` after a normal, redirected and failed navigation, after a reload and as the first row; the two open states.
- [x] 1.3 Plugin names in the Overview.
- [x] 1.4 `From` and the closed Payload.
- [x] 1.5 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.6 Docs in sync: `overview.adoc`, `timeline.adoc`; one line in `CHANGELOG.md`.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] both fixtures: the Overview names the plugin of the fixture and leads to it; Aurelia 2: go from / to About, the row says `From /`. Aurelia 1: go on from About to User, the row says `From /about`.

## Results

Built. Points of `design.md`:

- **What runs in the page:** `getPluginPanels()` without an id calls `panel()` of every plugin. The Overview reads `getPlugins()` instead, the list that decides whether the tab is shown; it calls nothing.
- **Two plugins with one label:** both are listed; the link goes by id.
- **Page before:** the last finished navigation row of the same page load, only when no navigation between the two is missing.

Decided while building:

- **Order:** design.md put the built-in names first, the requirement and the review ask for the order of the Plugins tab. The order of the tab is built.
- **Several apps:** a built-in panel stands in the app that has it. The list cannot say who registered an own one, so it stands in the first app.
- **No wrong `From`:** the list can have gaps: Record was pressed late, stopped in between, or Navigation was off. The router numbers its navigations, so a missing number leaves `From` out.
- **Page load read after the fact:** its row has no number. On Aurelia 2 the load is number 1. On Aurelia 1 our own script counts, from its injection on, so the first navigation after such a row has no `From`; the next one has.
- **Path of such a page load** is the address, with its query, as the title of its row says.
- Two more requirements of `overview-tab` are in the delta: "Links from the overview" and "Overview data from existing calls".

Bytes: 0. hook.js 259,890; hook-plugins.js 19,866; hook-agents.js 29,972; prehook.js 3,714.
