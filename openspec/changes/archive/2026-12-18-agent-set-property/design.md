## Context

Code read on HEAD `b5792b35`.

- `src/hook/agent-tools.ts` answers `devtoolstooldiscovery` (through `listen()`) with three read tools. Deps: `tree`, `state` (`getPropertySnapshot`), `timeline`. `setHideKeys` updates the `secret` pattern; `rows()` masks with `HIDDEN`.
- The inspector's inline edit of a top-level property calls `debugHost.setPropertyById` → hook `setPropertyById` → `watcher.setPropertyById` in `src/hook/watch.ts` (observer `setValue`, else field assignment; `selfWrite` only stops a Break on change pause). Aurelia 1 and 2 share it.
- `installAgentTools(window, { tree, state, timeline })` in `src/hook/install.ts:1143`.

## Decisions

**D1 Tool.** `aurelia_set_property`, input schema `{ id: string, name: string, value: {} }` with `id`, `name` and `value` required. Description: "Set one bindable or property of a component, by an id from aurelia_component_tree, as the inspector's inline edit does. Keys matching the Hide values setting cannot be set."

**D2 Same edit path.** New dep `set: (id, name, value) => SetPropertyResult`, wired to `hooks.setPropertyById` in `install.ts`. No second write path, no nested path (`setPropertyPath`) in this slice: the inspector's top-level edit is the path the user named; nested writes wait for an ask.

**D3 Guards, in this order, each an `{ error }`:**
1. Unknown id: the same text as `aurelia_component_state`.
2. `name` not in the snapshot's bindables or properties: "No property <name> on <id>. Call aurelia_component_state for its names." So an agent cannot add fields or overwrite methods.
3. `secret?.test(name)`: "<name> is hidden by the Hide values setting."
4. The current value, masked, holds `HIDDEN` at any depth (for example `user` with a `password` key): "<name> holds a value hidden by the Hide values setting." Checked on the snapshot row already read, so no second read.
An empty Hide values pattern (`secret === null`) skips 3 and 4, matching the read tools. Success returns `{ ok: true }`.

**D4 Verify first.** Before coding the tool, check in the e2e that an inspector already showing `counter` updates after `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.setPropertyById('<counter id>', 'value', 42)` run with `page.evaluate` (a write the panel did not start, as an agent's is), on both fixtures. If it does not, record it in Results and decide there: the panel refresh is panel-side, so it would be a separate small fix, not a hook change.

**D5 Wording.** The tool group's description becomes "Views of the Aurelia app on this page (component tree, one component's state, the Timeline) and setting one component property." The spec requirement "Read-only tools" becomes "Tools write only one property".

## Results

- D4: with the panel inspector showing `counter`, a tool write of `value` 42 shows 42 on the page and in the inspector within the poll, on Aurelia 2 and Aurelia 1. No panel fix needed.
- D3 as built: the checks run on the masked rows `aurelia_component_state` returns, so a hidden name and a hidden key at any depth both show as `[hidden]` and share one error, "<name> is hidden by Hide values." The texts are shorter than above ("No property <name> on <id>. See aurelia_component_state.", tool description "Set a component property by id, as the inspector's edit does. Hide values keys cannot be set.", group description "Read the Aurelia app on this page (component tree, one component's state, the Timeline) and set one property.") to save hook bytes.
- D4 (review fix): object rows of `getPropertySnapshot` are preview text, so masking them hid nothing nested. A `raw(id, name)` dep reads the live view-model value; when `hideInJson(toJson(value))` holds `[hidden]`, the row shows `[hidden]` as a whole for both `aurelia_component_state` and `aurelia_set_property`, which then refuses it.
- `build/hook.js`: 247,023 bytes before, 247,646 after (+623), over the 400-byte budget; 2,154 bytes stay under the 249,800 bar.

## Risks

- An agent can now change app state on any site where DevTools is open with the extension and chrome-devtools-mcp runs with the experimental flag. The user accepted this (decision B); the guide says it.
- A Break on change watch does not pause on an agent write, as for inspector edits (`selfWrite`). Accepted: same edit path.
