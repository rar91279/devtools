## Context

Code read on HEAD `19004d66`.

- E1: `sources-app.html:5-15` an icon-only `button.tool-btn[aria-label=Refresh]` with an inline SVG, `title="Read the values again"`, `disabled.bind="!selectedElement"`; then `span.toolbar-note` "Read only". The shared `refresh-button` (`src/sidebar/components/refresh-button.ts|html`: `things`, `refresh`, `disabled`; renders `button.text-btn.refresh-btn[data-icon=refresh]` with the word "Refresh", name "Refresh <things>", title "Read <things> again from the page") is registered in the panel only. Its styles (`base.css` `[data-icon=refresh]`, `search.css` `.refresh-btn`) are in `build/sidebar.css`, which `sources.html` links.
- PL2: `plugins-tab.ts:63-67` already sets `statusRefresh` and `statusItems` ("N panels"). Done; dropped.
- T3: `e2e/docs/screenshots.spec.ts` has no palette case; the palette opens from `PanelApp.onKeydown` (Ctrl+K). Antora `index.adoc:103` describes it without an image; `shortcuts.adoc:12` lists the key.

## Verify first

1. Confirm `refresh-button`'s `disabled` bindable reaches the button (it does in the template) and that the Sources toolbar's height does not grow with the text button at the Sources sidebar's default width (about 300 px).
2. Confirm the `.toolbar` in the Sources pane keeps "Read only" and the version on one line at 240 px; if not, the version wraps first (no new rule unless it breaks).
3. Confirm the screenshot spec's bridged panel opens the palette with `Control+K` (the overview case uses `openBridgedPanel`), and that the first-run hint does not show in that shot (the spec already marks it used).

## Decisions

**D1 E1.** Replace the button with `<refresh-button things="values" refresh.bind="() => refresh()" disabled.bind="!selectedElement">`; register `RefreshButton` in `src/sources/main.ts`. The word separates it from "Read only"; no divider needed. The accessible name changes from "Refresh" to "Refresh values".

**D2 T3.** Screenshot case `command-palette`: bridged panel on `/`, press Ctrl+K, type `user`, wait for the rows, shoot the panel. Antora `index.adoc` after the Ctrl+K paragraph: `image::command-palette.png[...]` with alt text that names the typed words and the rows shown. The builder adds the case and the reference; QA's run makes the image (the reference stays broken until then, as for other new shots).

## Byte budget

0 hook bytes.
