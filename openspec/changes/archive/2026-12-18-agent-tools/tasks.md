# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files and `bun run lint`; QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency, permission or manifest change; no `chrome.debugger`; no pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Builds after `list-columns`. Commit each finished task.

## 1. Verify first

- [x] 1.1 Design D1 (a) and (b); record the date and the sources read in Results. Stop and report if the API changed.

## 2. Discovery and tree

- [x] 2.1 Failing unit tests: a synthetic `devtoolstooldiscovery` event with a `respondWith` spy gets one group named "Aurelia DevTools" with three tools and draft-07 object schemas; `aurelia_component_tree` returns ids and names for an Aurelia 2 and an Aurelia 1 tree; more than 2000 nodes sets `truncated`.
- [x] 2.2 Design D2 and the tree tool; 2.1 passes.

## 3. State and Timeline

- [x] 3.1 Failing unit tests: `aurelia_component_state` returns bindables and properties, masks a `password` property, returns an error object for an unknown id; `aurelia_timeline_rows` honours `limit`, masks payload keys, says when not recording.
- [x] 3.2 Design D3 for both tools; 3.1 passes.

## 4. E2e, docs, check

- [x] 4.1 E2e on both fixtures: open DevTools on the fixture so the hook is installed, dispatch a synthetic discovery event in the page, call each tool's `execute`, check tree ids, one component's state and Timeline rows after recording a click.
- [x] 4.2 User guide and Antora "Agent tools" section: what the tools return, chrome-devtools-mcp 0.25.0+ with `--categoryExperimentalThirdParty=true`, tools exist only where the hook is installed, default secret masking, experimental.
- [x] 4.3 `build/hook.js` bytes before and after in Results (target at most +3 KB); `bun run lint`, `bun x openspec validate agent-tools --strict`, `bun run build`.
