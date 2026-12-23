## Why

Round 90 gave the Settings footer links the accent link colour (`.settings-about a { color: var(--accent-text) }`, `src/sidebar/styles/settings-page.css:178`). Two other text links still use the browser's default link colour: "Why?" after a failed Reveal, Open or Scroll (`src/sidebar/components/inspector-view.html:96`) and "Troubleshooting" in the not-found notice (`src/sidebar/components/state-notice.html:12`). They look foreign next to the rest of the UI, whose links are Aurelia magenta.

## What Changes

- "Why?" and "Troubleshooting" use `--accent-text` (light `#9a2569`, dark `#f09ac9`), like the Settings footer links and `.link-btn`. One shared rule for plain text links in notices; no new colour token.
- Underline and hover stay as the browser draws them for a link (the Settings footer links do the same).

## Capabilities

### Modified Capabilities
- `ui-theme`: one added requirement, text links use the accent text colour.

## Impact

`src/sidebar/styles/base.css` (one rule, or the Settings rule moved there as one selector list), `tests/` style test reading the stylesheet. Both surfaces (panel, Elements pane) and the Sources pane where the notice shows. 0 hook bytes. The UX expert reviews light and dark.
