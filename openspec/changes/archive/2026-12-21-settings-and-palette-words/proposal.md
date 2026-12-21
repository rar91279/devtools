## Why

Round 84 Settings small findings of `docs/team/tab-review-2026-12-21.md` (3.63 Track updates sits under Recording although it is about the Components tree; 3.64 "From your dev server." does not say what came from it, and the Timeline buffer gives no hint about memory) and, from the final noise sweep over every pane, the command palette findings 3.61 (duplicate `user-card` rows look the same) and 3.62 ("Settings" and "Keyboard shortcuts" do not say what they do), which no other round planned.

## What Changes

- Settings: Track updates and its Outline updates setting move to the end of the Components group; Recording keeps the Performance panel, the Timeline buffer and Record origins.
- The Project root note reads "Detected from your dev server.".
- The Timeline buffer field's title says "Each kept event uses memory in the page and in DevTools." (a title, no new line).
- Command palette: "Open Settings" and "Show keyboard shortcuts"; component rows whose name appears more than once say where they are: "in <parent> · 2 of 3", after the frame when there is one.

## Capabilities

### Modified Capabilities
- `devtools-settings`: group of Track updates, the detected root note, the buffer title.
- `devtools-panel`: palette action words and duplicate row details.

## Impact

`src/sidebar/components/settings-page.html|ts`, `src/panel/panel-app.ts`, `src/panel/tabs/components-tab.ts` (`paletteRows`), unit specs, Settings and palette e2e, `settings.adoc`, `index.adoc` / `docs/user-guide.md` palette lines. 0 hook bytes. Both surfaces (Settings), panel only (palette). Aurelia 1 and 2.
