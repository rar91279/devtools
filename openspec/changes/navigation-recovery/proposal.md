## Why

Round 7 gave every navigation failure a reason and a next step, but three cases still end the user's path: Open in editor lists several same-named files as text nobody can click; Reveal in Elements and Scroll into view on a component that is gone say so but offer nothing to do; and the Elements pane tells the user to "Choose the frame in the Aurelia panel" without a way to get there (`backlog.md` round-8 candidates 2, 3 and 10; `ux-audit-round-7.md` findings 3 and 10).

Roadmap feature id: `navigation-recovery` (roadmap "Next: round 9", item 5; architecture §15 R9-5).
Dependencies: round 7 `workspace-first-sources` (navigation copy), `workspace-editor-root` (editor messages), `plain-words` (not-found checks); round 8 `inspector-links` (inspector navigation notices); `frame-selection`.

## What Changes

- Several matching files: "Several files are named <name>. Pick one:" with one button per file (at most 5) that opens it in the editor.
- Component gone: the notice "This component is no longer on the page." gets "Select parent" (panel: the Components tab's existing action; pane: reveals the nearest ancestor still on the page in Elements, which the pane then follows).
- Elements pane "not found" notice: "Choose the frame in the Aurelia panel" becomes a link that opens the panel with the Frame select focused.
- Aurelia 1 and 2.

Out of scope: choices for Open in Sources, remembering a choice, a shared chooser popover.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-source-navigation`: ADDED file choices for several matches.
- `component-inspector`: ADDED file choice buttons and "Select parent" in navigation notices.
- `elements-sidebar`: ADDED the frame link in the not-found notice.

## Impact

- `sidebar-debug-host.ts`: `locateForEditor` returns `{ error, choices }`; new `openFileInEditor(choice)`; `revealConnectedAncestor(componentKey)`.
- Hook: `getConnectedAncestor(componentKey): Node | HookCallError`.
- `types.ts`: `EditorOpenResult.choices?: EditorFileChoice[]` (`{ path: string; absolute: string }`); `OpenPanelMessage.focus?: 'frame'`.
- `inspector-view.ts|html` (choices, Select parent, bindable `selectParent`), `components-tab.ts` / `panel-app.ts` (pass `selectParent`), `sidebar-app.ts`, `state-notice.ts|html` (frame link), `panel-app.ts` (`focus: 'frame'`).
- Tests: debug host, hook, `inspector-view`, `state-notice`, `panel-app` unit specs; e2e `sidebar.spec.ts` (or `inspector-devtools.spec.ts`), `iframe-apps-devtools.spec.ts`.
- No new dependency, no manifest change.
