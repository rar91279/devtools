## Why

User decision on round 57 ASK USER 1 (2026-12-17, verbatim "1 - try it"): build a first slice that exposes the page hook to AI agents through Chrome's experimental DevTools third-party tools API; spike quality is allowed; read-only tools first; nothing that edits app state; never Copy as Markdown or copy context for AI. Roadmap "Next: round 58" item 3; backlog "## Round 58" item 3 and the Post-RC1 agent-tools row.

API verified on 2026-12-18 against the Chrome docs ("Expose custom application states to AI agents with third-party tools", developer.chrome.com/docs/devtools/agents/use-cases/third-party-tools; blog "Introducing third-party developer tools for Chrome DevTools for agents", 2026-06-18; devtools-frontend `for_agents/docs/third-party-developer-tools.md`):

- Chrome DevTools for agents dispatches `devtoolstooldiscovery` on the page's `window` after each navigation and whenever it needs a fresh list; the listener calls `event.respondWith(group)`.
- `ToolGroup { name; description; tools: ToolDefinition[] }`, `ToolDefinition { name; description; inputSchema /* JSON Schema draft-07 */; execute(args): unknown }`.
- Agents list tools with `list_3p_developer_tools` and run one with `execute_3p_developer_tool` (or `evaluate_script` calling `window.__dtmcp.executeTool()`); DevTools validates the input against `inputSchema`.
- Requires Chrome DevTools for agents (chrome-devtools-mcp) 0.25.0+ with `--categoryExperimentalThirdParty=true`; experimental, names may change.

It needs no manifest permission and no `chrome.debugger`: the listener is plain page JavaScript in the MAIN world.

## What Changes

- The page hook (`build/hook.js`, already in the MAIN world of every page where the Aurelia DevTools were opened) registers a `devtoolstooldiscovery` listener at install and answers with an "Aurelia DevTools" tool group of three read-only tools:
  - `aurelia_component_tree`: the component tree (ids, names, kinds, children), Aurelia 1 and 2.
  - `aurelia_component_state`: bindables and properties of one component by id (`aui-N` from the tree), values sanitized and masked by the default hide-secrets keys.
  - `aurelia_timeline_rows`: the last N Timeline rows (default 100, at most 500), masked; says when the Timeline does not record.
- No new content script, no pre-hook change: the tools exist where the hook is installed (DevTools with the extension opened once on the tab, or an agent that evaluated `build/hook.js` itself). An all-sites discovery listener that loads the hook on demand would need `build/hook.js` in `web_accessible_resources` (exposed to every site): not built, recorded for the user.

## Capabilities

### New Capabilities
- `agent-tools`: read-only Aurelia tools for agents through the DevTools third-party tools API.

## Impact

- New `src/hook/agent-tools.ts`, wired in `src/hook/install.ts`; reuses `getComponentTreeV2`, the component-info reader, `timeline.get`, `sanitize.ts` and `src/shared/hide-secrets.ts`.
- Unit tests `tests/hook-agent-tools.spec.ts`; e2e that dispatches a synthetic discovery event on both fixtures; guide and Antora "Agent tools" section; `build/hook.js` grows (target at most +3 KB).
- No manifest, permission, dependency or pre-hook change; no `chrome.debugger`.
