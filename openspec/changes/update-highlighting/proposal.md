# Proposal: update-highlighting

## Why

Users cannot see which components re-render when state changes. Angular DevTools answers this with "Highlight components undergoing change detection" and per-component counts. Aurelia has no change-detection cycle, but every DOM write goes through a binding's `updateTarget`, so the same signal is available cheaply (spike, `docs/team/aurelia-capabilities.md` §13.1: about 0.25 µs per call with the flag on, noise with it off).

Feature id: `update-highlighting` (roadmap "Next: inspired by Angular DevTools", item 4; analysis A3 / P12). Dependencies, all already shipped: `controller-component-tree` (tree walk, `aui-N` ids, `stream.ts` push path, `setStreaming`), `overlay-highlight-and-reveal` (overlay palette and rect code), `devtools-settings` (gear dialog, preferences, cross-surface sync), and the shell's capture-phase shortcut listener.

## What Changes

- New opt-in setting "Flash components on update" (default off), preference `au-devtools.updateHighlight`, toggled from the gear dialog or with **Alt+U** anywhere in the panel or the Elements sidebar pane.
- Page hook: patches `updateTarget` on the binding prototypes that own it (ContentBinding, PropertyBinding, InterpolationBinding, AttributeBinding when present), found through `controller.bindings` instances by prototype walk, never by class name. With the flag off the patch is one boolean check.
- An update counts only when the owning controller is activated (`state === 2`); the first render does not count. Updates in template-controller views count on the nearest custom element. Owners are resolved through a shared binding-to-controller WeakMap module (reused later by `message-bus-tab`).
- Page flash: a second overlay host `<au-devtools-updates>` (closed shadow root, `pointer-events:none`, `aria-hidden`) draws one 2px magenta outline per updated component per animation frame, for 600 ms after the last update, max 50 boxes per frame, no fade under reduced motion. Read-only test seam `getUpdateFlashes()`.
- Panel Components tree: an `×N` count badge per row (last badge, briefly `--accent-text` after it changes, included in the row `aria-label`), and a `Clear counts` toolbar button. The count is not interactive. This replaces the analysis doc's "click the count to clear" (UX decision: a single click on a row only selects).
- Flashing stops when DevTools closes (devtools-page port to the background, relayed to the page through the content script), but not when the panel is merely hidden. Navigation resets counts; the setting is re-applied to the new hook after injection.
- Error states: Aurelia 1 shows "Not available for Aurelia 1." (Alt+U does nothing but announce it); a missing or failing hook method shows an inline error with Retry.

Aurelia v1: **Not supported in this version.** The checkbox is `aria-disabled` with that reason; all existing v1 behaviour works as before.

Out of scope: per-binding breakdown (A5 `reactivity-graph`), counts in the Elements sidebar inspector, counts rolled up onto collapsed ancestors, a history of updates (A2/A6), separate flashes for template controllers or repeat items, and two-way `fromView` writes (`updateSource`).

## Capabilities

### New Capabilities
- `component-update-highlighting`: opt-in tracking of binding-driven DOM updates per component: the hook patch and counting rules, the page flash layer, tree counts and clearing, the Alt+U shortcut, lifetime (DevTools close, navigation) and error states.

### Modified Capabilities
- `devtools-settings`: adds requirements for the "Flash components on update" checkbox with its hint and the `au-devtools.updateHighlight` preference (default off, synced between surfaces). Existing requirements are unchanged.

## Impact

- Hook: new `src/hook/binding-owners.ts`, `src/hook/updates.ts` and `src/hook/patch.ts` (`wrapOnce` moved out of `timeline.ts` so both modules share one patching mechanism); `src/hook/install.ts` wires four methods; `src/hook/overlay.ts` exports its palette constants.
- Contracts: `src/shared/types.ts` gains `UpdateHighlightStatus`, `UpdateFlash`, `UpdateCountsPayload`, the `update-counts` `HookEventKind`, the new optional `AureliaHooks` members, and the DevTools-close envelopes (`DEVTOOLS_PAGE_PORT_PREFIX`, `DevtoolsClosedMessage`, `ContentToPageMessage`) used by hook, content script, background and devtools page.
- Extension: `src/devtools/devtools.ts` (apply preference after every hook install, keep-alive port), `src/background/background.ts` (port disconnect relay), `src/contentscript/contentscript.ts` (forward "devtools closed" to the page).
- UI: `src/sidebar/preferences.ts`, `src/sidebar/devtools-shell.ts` (Alt+U, sync, status), `src/sidebar/sidebar-debug-host.ts` (eval wrappers), `settings-popover.html|ts`, `src/panel/tabs/components-tab.html|ts`, `src/sidebar/components/tree-view.ts` (badge modifier), `src/sidebar/sidebar-app.css`.
- Tests: new unit specs for the hook module and shell shortcut; Playwright specs on the panel-bridge path, one on the real DevTools CDP path, and one against a `--mode production` fixture build (new fixture script).
- Docs: `docs/user-guide.md` (setting, shortcut table, parent-flash note); `docs/team/architecture.md` (§4 envelopes, §4.1 row for the four methods, §5 page-bound message direction).
- No new dependencies. No new manifest permissions (`runtime.connect` and `tabs.sendMessage` need none).
