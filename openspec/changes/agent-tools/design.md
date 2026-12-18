## Context

Code read on HEAD `42aad847`.

- `src/hook/index.ts` installs `install()` once per page into `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__`; it has no teardown, so the hook stays after DevTools closes, until the page reloads. The devtools page injects it when DevTools opens on the tab.
- `install.ts` hook methods: `getComponentTreeV2({ cached })` (Aurelia 1 and 2, `ComponentTreeSnapshot`), `getCustomElementInfo(element)`, `overlay.getHostElement(id)`, `getTimeline: timeline.get(sinceSeq)` (`TimelineSnapshot`), `sanitize.ts` for values.
- `src/shared/hide-secrets.ts` `DEFAULT_HIDE_KEYS`, `secretPattern`, `stringifyHidden`. The user's own hide pattern is a panel preference the page does not see.
- API (verified 2026-12-18, see proposal): `devtoolstooldiscovery` on `window`, `event.respondWith(ToolGroup)`, `ToolDefinition.execute(args)`; experimental.

## Decisions

**D1 Verify first (task 1).** (a) Re-read the three sources named in the proposal on the day of the build; if the event or `respondWith` names changed, stop and report. (b) Whether `respondWith` must be called synchronously in the listener is not documented: call it synchronously (the docs' examples do). (c) The real round trip with chrome-devtools-mcp 0.25.0+ and `--categoryExperimentalThirdParty=true` is a manual checklist item for the user (running it would download an npm package outside the project); the e2e test checks the contract with a synthetic event.

**D2 Listener.** `installAgentTools(window, deps)` in `src/hook/agent-tools.ts`, called once from `install()`: `window.addEventListener('devtoolstooldiscovery', (event) => event.respondWith?.(group))`, where `group` is built once. The listener is skipped when the devtools opt-out applies (it runs inside the installed hook only). No work happens until an agent asks.

**D3 Tools (read-only).**
- `aurelia_component_tree`, input `{}`: `{ version, components: [{ id, name, kind, children }] }` from `getComponentTreeV2()`, trimmed to these fields; at most 2000 nodes with `truncated: true` past that.
- `aurelia_component_state`, input `{ id: string }` (required): host element via `overlay.getHostElement(id)`, info via the existing component-info reader; returns `{ id, name, bindables: [{ name, value }], properties: [{ name, value }] }` with values as the inspector previews them (sanitized, depth-limited), passed through `stringifyHidden` with `secretPattern(DEFAULT_HIDE_KEYS)`; unknown id gives `{ error: 'No component with id <id>. Call aurelia_component_tree for ids.' }`.
- `aurelia_timeline_rows`, input `{ limit?: integer 1..500 }`: the last rows of `timeline.get()` (`id`, `t`, `layer`, `title`, `componentName`, `duration`, `payload`, `cause`), masked the same way; when not recording `{ recording: false, rows: [...], note: 'The Timeline is not recording. Start it in the Aurelia panel.' }`.
Errors are returned as `{ error }`, never thrown. Nothing writes to the app; there is no tool that calls a method, sets a value or publishes.

**D4 Not built.** Edit tools; selected-component tool (the DevTools selection lives in the extension, not in the page; agents pass an id from the tree); an all-sites content script or `web_accessible_resources` entry; Copy as Markdown or copy context for AI; WebMCP.

## Results

- Task 1 (2026-12-18, build day): re-read the Chrome docs page (developer.chrome.com/docs/devtools/agents/use-cases/third-party-tools) and devtools-frontend `for_agents/docs/third-party-developer-tools.md`. Names unchanged: `devtoolstooldiscovery` on `window`, `event.respondWith(ToolGroup)`, `ToolGroup { name, description, tools }`, `ToolDefinition { name, description, inputSchema (JSONSchema7), execute(args) => unknown }`, draft-07 only, `--categoryExperimentalThirdParty=true`, 0.25.0+. Neither source says `respondWith` must be synchronous; the listener calls it synchronously. No permission is named. The blog post was not re-read; the two primary sources agree.
- The state tool reuses the hook's `getPropertySnapshot` (the inspector's serialized rows) and returns no `name`: the agent has it from the tree. A row whose own name matches the default keys is hidden as a whole, nested keys through `stringifyHidden`.
- Task 4: `build/hook.js` 245,343 bytes before, 247,997 after (+2,654, target at most +3 KB). Pre-hook unchanged at 3.74 kB. E2e `agent-tools-devtools` passes on Aurelia 2 (4192) and Aurelia 1 (4175). The real chrome-devtools-mcp round trip is left to the manual checklist.

## Risks

- Experimental API: names may change; the listener costs nothing if the event never fires.
- The user's own hide pattern is not applied page-side; the tools use the default keys, the guide says so.
