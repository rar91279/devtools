## Context

Read on HEAD `d3d6bc93`.
- `component-search.html` renders the listbox only with results; no empty line, no live region.
- `state-notice.ts:15-20` `IFRAME_CHECK` "App in an iframe? Open the Aurelia panel to pick its frame." is the first not-found item on both surfaces (the pane only with an iframe app).
- `src/popups/missing.html`: a heading only; `enabled-v1.html`, `enabled-v2.html`: heading and one sentence; none has `<html lang>` or `color-scheme`.
- `panel-app.ts:384-392` `togglePicker` calls `hideFirstRunHint()`, which writes `PREF_FIRST_RUN_HINT` (`au-devtools.panel.first-run-hint`, `preferences.ts:14`) to `localStorage`; the sidebar's picker (`DevtoolsShell.togglePicker`) does not.

## Verify first

1. Confirm the panel never shows not-found while an iframe app runs (the Components tree lists frame rows and the panel detects through `listFrames`); if it can, keep the panel's iframe item with the new pane wording minus "in Elements" and say so in the commit body.
2. Check that panel and pane share the extension origin's `localStorage` (both are extension pages), and whether an open panel needs to hear the change (`storage` event) or reads it on its next open; reading on next open is enough.
3. Grep `e2e/` for "Open the Aurelia panel to pick its frame", "Open DevTools (F12)" and the popup texts.
4. The popups are copied as static files: check the Vite copy step keeps them unchanged (no inline script added; CSP).

## Decisions

**D1** `component-search`: while `searchQuery.trim()` has text, the dropdown is open and there are no results, render `<div class="search-empty" role="status">No component matches "x"</div>` inside the dropdown (not an option).

**D2** `IFRAME_CHECK` for the pane: "App in an iframe? Select an element inside it in Elements."; the panel's not-found list drops the iframe item (D1 of Verify first decides).

**D3** `missing.html`: heading, then two `<p>` lines (the panel's texts). Popups: `<!doctype html><html lang="en">`, the `color-scheme` meta, the macOS key in the sentence.

**D4** `DevtoolsShell.togglePicker` (sidebar) writes `PREF_FIRST_RUN_HINT` false through `writePref`; the panel keeps its own call.

## Noise check (UX expert)

The no-match line shows only when a search fails; the popup lines are the panel's own two checks, nothing new; the panel loses a line.

## Not done

- 3.81 (Q6), 3.83 (true at HEAD).
