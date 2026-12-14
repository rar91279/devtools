## Why

Backlog "#77 rest" keeps three iframe gaps that round 32 `iframe-gaps` did not build: same-URL frames, `about:blank`/`srcdoc` frames and a merged multi-frame tree. The user decided for round 42 ("the merged frame tree (#77)", answer "Merged tree only", 2026-12-14): one Components tree with every reachable frame app under its iframe, replacing the Frame select, for frames with distinct URLs; same-URL and `about:blank`/`srcdoc` frames stay documented limits, and that part of the row is closed as not buildable (`inspectedWindow.eval` addresses frames only by `frameURL`; a frame id needs `chrome.debugger` or new permissions; blank frames would need content scripts in every blank frame of every page, round 33 review).

Today the panel inspects one frame at a time (architecture R6-6): the user must know that an app sits in an iframe, open the Frame select and switch, and every tab mounts again.

Roadmap feature id: `merged-frame-tree` (roadmap "Next: round 42", item 4). Dependencies: none; it comes last because it is the largest item.

## What Changes

- The Components tree shows each iframe that runs an Aurelia app as a frame row ("iframe localhost:4174/") under the component that renders the iframe in the top frame (at the top level when no owner is found), with that frame's app tree inside it.
- A frame's tree is read only when its row is expanded; at most 8 frame rows are listed; a page without iframes costs nothing more than today.
- Selecting a component inside a frame inspects it there (inspector, editing, highlight, Reveal in Elements, console references) without mounting the Components tab again. The other tabs follow the frame of the selected component; a muted toolbar label "App in <frame>" says which one when it is not the top frame.
- The Frame select is removed. The Elements pane's "App in an iframe?" link and Open in Aurelia panel across frames point at the frame rows.
- Architecture R6-6 (one frame per surface) is replaced by a new decision row.
- The guide and Antora "Apps in iframes" text, the iframe e2e specs and the docs screenshots follow.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `frame-selection`: discovery feeds the tree; the Frame select requirements are removed; the panel reads several frames.
- `component-tree-ui`: frame rows.
- `elements-sidebar`: the iframe link and Open in Aurelia panel use frame rows.
- `hook-event-stream`: the panel accepts batches from every frame it reads.

## Impact

`src/panel/panel-app.ts|html` (Frame select removed, "App in" label), `src/panel/tabs/components-tab.ts|html`, `src/sidebar/components/tree-view.*` (frame row kind), `src/sidebar/sidebar-debug-host.ts` (tree read and selection in a given frame, frame owners), `src/sidebar/devtools-shell.ts`, `src/devtools/devtools.ts` (streaming in several panel frames), `src/hook/` (a small `getFrameHosts` read in the top frame), `src/shared/types.ts`; unit tests; `e2e/tests/iframe-apps-devtools.spec.ts`, `navigation-recovery-devtools.spec.ts` (frames part), the Elements pane frame e2e; `docs/user-guide.md`, Antora components and elements pages, `docs/team/architecture.md`; docs screenshots that show the toolbar. No new dependency, permission or manifest change; the pre-hook unchanged (3753 bytes, at most 3840); `hook.js` under its bar.
