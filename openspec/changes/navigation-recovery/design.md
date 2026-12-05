# Design

## Context

- `locateForEditor` (debug host) falls back to `locator.byName(name)` when the function text is not found; several matches return `{ error: 'Several files are named <name>: a, b, c. Turn on source maps so the exact file can be found.' }`.
- The inspector shows navigation failures in `navError` (`notice notice-error`, `role="alert"`, "Why?" link). `NAV_ERRORS.reveal` = "This component is no longer on the page. Select it again.".
- `components-tab.selectParent()` walks `knownParents` to the nearest live ancestor; the stale header already offers it.
- `state-notice` lists the not-found checks; `IFRAME_CHECK` = "App in an iframe? Choose the frame in the Aurelia panel." (pane: only when the page has iframes).
- `OpenPanelMessage { componentId?, tab? }` opens the panel; the panel has the Frame select (`.frame-select`).

## Decisions

**D1 Choices.** `locateForEditor` returns `{ error: 'several', name, choices }` with every match (`relative` as `path`, `absolute`). `openInEditor` passes it through as `EditorOpenResult { ok: false, message: 'Several files are named <name>. Pick one:', choices }`. `openFileInEditor(choice)` opens `choice` at line 1 through the same editor URL path and returns the usual outcome ("Opened <path>:1 in <editor>").

**D2 Choice buttons.** The inspector's navigation notice renders, when `choices` exist, a list of `text-btn`s (text = path, `aria-label` "Open <path> in editor") for the first 5, then "and <n> more. Turn on source maps so the exact file can be found." when there are more. Activating one opens it and replaces the notice with the outcome (success clears it, as other opens). The same notice shape is used wherever `openInEditor` results are shown with a notice (inspector; announcer-only places announce the message without buttons).

**D3 Select parent.** For a `reveal` or `scroll` failure whose reason is "gone", the notice text is "This component is no longer on the page." with a `text-btn` "Select parent". The inspector gets a bindable `selectParent: (() => boolean) | null`. Panel: the Components tab passes its `selectParent()` (returns whether a parent was found). Pane: the shell passes `debugHost.revealConnectedAncestor(componentKey)`, which runs `navigate(inspectSource('getConnectedAncestor', key))`: the hook resolves the instance (registry `WeakRef`), walks `controller.parent` to the first controller whose host `isConnected` and returns that host; the pane then follows `$0`. When neither finds a parent: "Its parent is no longer on the page either. Select a component on the page.".

**D4 Frame link.** In `state-notice`, the iframe check renders "App in an iframe?" followed by a link-button "Choose the frame in the Aurelia panel" when a bindable `openFrames` callback is set (pane). The pane passes `debugHost.openPanel(undefined, undefined, 'frame')`, which sends `OpenPanelMessage { focus: 'frame' }`; the panel focuses the Frame select (or, when it is hidden because there is one frame, announces "This page has no other frames with an Aurelia app."). The pane announces "Choose a frame".

## Contracts (architecture §4)

- `EditorFileChoice { path: string; absolute: string }`; `EditorOpenResult.choices?: EditorFileChoice[]`.
- `OpenPanelMessage.focus?: 'frame'`.
- Hook method `getConnectedAncestor(componentKey: string): Node | HookCallError`.

## Aurelia 1 vs 2

Both: the editor lookup is version-neutral, `controller.parent` exists on v1 and v2 controllers (v1: `controller.view`'s owner chain is not walked; when v1 has no `parent`, the fallback copy shows), and the frame link is framework-independent.

## Risks

- A detached controller already collected: the `WeakRef` is empty, fallback copy.
- A chosen path the editor cannot open: the normal editor outcome copy.

## Out of scope

Choices for Open in Sources, remembered choices, a shared popover.
