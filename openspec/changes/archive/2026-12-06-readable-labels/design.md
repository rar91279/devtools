# Design

## Context

- `BADGE_WORDS` in `components-tab.ts`: `tc` (word "template controller"), `attr` ("attribute"), `#shadow` ("shadow"), `containerless`; badges are `aria-hidden` and their words join the row's `aria-label`.
- `DevtoolsShell.versionLabel` returns "Aurelia <n>" or "Aurelia"; both headers show it; the detection announcement uses it ("<label> app detected").
- The inspector header has icon buttons (Reveal, Open in Sources, Open in editor, Copy as JSON, Log to console, Show in Services) and the `⋯` menu with shortcuts; below 260/400 px only the menu shows ("Compact header actions").
- `store-tab.ts` clears on `isClearShortcut` or Ctrl/Cmd+K; `shortcuts.ts` has the Ctrl+K row; a unit test keeps `shortcuts.adoc` in sync.

## Decisions

**D1 Badges.** `tc` -> text "template", title "Template controller: adds, removes or repeats views (if, repeat.for, with, promise …)"; `attr` -> "attribute", title "Custom attribute"; `#shadow` -> "shadow", title "Rendered inside a shadow root"; `containerless` keeps its text, title "Renders without a host element". Words for screen readers stay as today. Tree search keeps matching both the new text and the word.

**D2 Version label.** `versionLabel` returns "" when the version is unknown; the header `span` renders only when it is not empty. The detection announcement uses its own getter (`"Aurelia app detected"` when unknown, `"Aurelia <n> app detected"` otherwise), so its copy is unchanged.

**D3 Header labels.** Reveal, Open in Sources and Open in editor get a `<span class="action-label">` ("Elements", "Sources", "Editor"), hidden by default and shown by `@container inspector (min-width: 560px)` in the panel only (the pane never shows them). `aria-label`s are unchanged, so the labels are `aria-hidden`. Copy as JSON leaves the header row and stays in the `⋯` menu as "Copy as JSON" (it is already there); Log to console and Show in Services stay icons.

**D4 Ctrl+K.** `store-tab` drops the `k` branch; `shortcuts.ts` and `shortcuts.adoc` drop the row; the Store's Clear title stays "Clear action log (Ctrl+L)".

**D5 Screenshot pass.** Regenerate the Antora screenshots with `e2e/docs/playwright.config.ts`, check light and dark at 360, 720 and 1200 px; no overflow in the header at 560-720 px.

## Aurelia 1 and 2

All four changes are framework-independent.

## Risks

- e2e selectors on the old badge text (`tc`, `attr`, `#shadow`): updated in this change.
- Header width between 560 and 720 px with labels: checked in the screenshot pass; the container query threshold moves up if it overflows.

## Out of scope

A legend, labels in the pane, new shortcuts.

## As built

- D1: the Elements pane's Find component results use the same "shadow" word (and the titles for `shadow` and `containerless`), so the two surfaces read alike.
- D2: the announcement keeps its text through `versionLabel || 'Aurelia'` instead of a second getter.
- D3: the labels render only when the inspector is not `compact` (the pane), so the pane never has them in the DOM; the 560 px container query shows them. Copying from the menu announces "Copied component as JSON", because the header icon that showed the check mark is gone.
- D4: the in-field Ctrl+K unit test stays; it still checks that keys inside the Dispatch field do nothing.
