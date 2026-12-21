## Why

Round 78 item 4: gap G5 of `docs/team/parity-research-2026-12-21.md` with the user's direction of 2026-12-21 ("put the guidance in the tool descriptions, keep playbook small"), and the agent findings 3.74, 2.9 and 3.72 of `docs/team/tab-review-2026-12-21.md`.

- An agent sees only the tool names and descriptions. Today they say what each tool returns, not when to call it, what to call first or next, or (3.74) which `aurelia_read` areas need an id. Svelte ships skills for this; the user wants it in the descriptions, nothing published.
- 2.9: `agent-tools.adoc` has no setup path; with a default chrome-devtools-mcp the tools never appear.
- 3.72: the page says the tools "stay until the page reloads"; they stay while DevTools is open, also across reloads (verify first).

## What Changes

- Every tool description (and the group description) says in one or two short sentences when to use it and what to call first or next; `aurelia_read` names the areas that need an id and what the id is (component id, store name, container id, path). The group description says to start with `aurelia_issues`, and where ids come from. Short, because agents read all of them on every call: each tool description at most 200 characters, all together at most about +700 bytes in `hook.js`.
- `agent-tools.adoc` gets "Set up" (chrome-devtools-mcp with `--categoryExperimentalThirdParty=true`, attached to your own Chrome with the extension loaded, DevTools opened once on the tab), one "Troubleshooting" list (no Aurelia tools: flag, extension, DevTools not open on that tab) and a small "Recipes" section of about one screen: before/after with `aurelia_profiler`, record a flow with `aurelia_timeline`, check a route with `aurelia_read route`. The same in `docs/user-guide.md` Agent tools, shorter. No skill package, no prompt file, nothing published.
- Built last, after items 1-3, so it describes the final tool set.

## Capabilities

### Modified Capabilities
- `agent-tools`: descriptions guide the agent; where the tools work across reloads.

## Impact

`src/hook/agent-tools.ts` (description strings only); unit `tests/hook-agent-tools.spec.ts`; docs `docs/antora/modules/ROOT/pages/agent-tools.adoc`, `docs/user-guide.md` Agent tools. e2e: none new (`agent-tools-devtools` already reads the discovery answer). `build/hook.js` at most +700. No dependency, permission or manifest change.
