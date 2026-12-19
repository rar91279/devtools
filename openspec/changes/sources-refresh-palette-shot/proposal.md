## Why

User decision of 2026-12-19 (backlog "Round 73"): build the unpicked round 69 UX review rows. The last group:
- E1. The Sources pane Refresh is an icon only, right before the "Read only" text, so it reads as one control "Refresh: Read only". Everywhere else Refresh carries the word.
- T3. docs/antora has no screenshot of the command palette (Ctrl+K), the panel's best discovery tool.
- PL2 (Plugins status bar "N panels") is already done at HEAD: round 72 `status-bar-refresh` gave Plugins `statusItems` "N panels" and the status bar Refresh (`plugins-tab.ts:63-67`). Dropped, nothing to build.

Feature id: `sources-refresh-palette-shot` (round 73 item 3). Dependencies: `sources-sidebar` (archived), `command-palette` (archived), `status-bar-refresh` (archived). 0 hook bytes.

Aurelia 1: the Sources pane and the palette work the same on Aurelia 1; nothing version-specific.

## What Changes

- The Sources pane toolbar uses the shared `refresh-button` ("Refresh" word with the refresh icon, name "Refresh values", title "Read values again from the page", disabled without a selected element) in place of the icon-only button; "Read only" follows it.
- The docs screenshot spec gets a `command-palette` case (the palette open with a few words typed); Antora `index` shows `command-palette.png` under the Ctrl+K paragraph. QA's screenshot run produces the image.

## Capabilities

### Modified Capabilities
- `sources-sidebar`: Refresh with its word.

## Impact

- `src/sources/sources-app.html`, `src/sources/main.ts` (register `RefreshButton`).
- Unit: `tests/sources-app.spec.ts` (button name and word).
- e2e (written, QA runs): `sources-pane-devtools.spec.ts:201` clicks `[aria-label=Refresh]`, becomes "Refresh values"; `e2e/docs/screenshots.spec.ts` new `command-palette` case.
- Docs: `docs/user-guide.md` and Antora `components` (Sources pane Refresh), Antora `index` (palette image and alt text).
