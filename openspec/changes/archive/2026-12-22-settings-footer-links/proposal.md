## Why

The user (2026-12-22): the Settings footer should say the extension is unofficial and link to the Aurelia home page and the Aurelia docs. The manifest author, the README, the user guide, the docs start page, footer and header already say "Unofficial - original by Aurelia Team" (cf184259, 79c86eb4, a56caa41); the Settings footer, the only place in the extension that names it, still reads only "Aurelia DevTools 2.0.0-rc.3 / Aurelia 2 on this page / User guide". The Antora docs header links "Aurelia docs" and "GitHub" but not the Aurelia home page.

## What Changes

- The Settings `.settings-about` footer (shared `settings-page`, so the panel and the Elements pane; the Sources pane has no Settings) gets a line "Unofficial fork - original by Aurelia Team", where "original by Aurelia Team" links to https://github.com/aurelia/devtools, and its link line becomes "User guide · Aurelia home page · Aurelia docs" (https://aurelia.io, https://docs.aurelia.io). Every link opens a new browser tab (`target="_blank" rel="noopener noreferrer"`, as the extension's other external links do). Muted style, no buttons.
- The Antora header (`docs/antora/supplemental-ui/partials/header-content.hbs`, authorized by the user for this link only) gets "Aurelia" (https://aurelia.io) before "Aurelia docs".
- The user guide Settings section and `settings.adoc` describe the new footer. QA regenerates the settings screenshot.

## Capabilities

### Modified Capabilities
- `devtools-settings`: the About line names the extension as unofficial and links the Aurelia home page and docs.
- `user-docs`: the docs header links the Aurelia home page.

## Impact

Code: `src/sidebar/components/settings-page.ts|html`, `src/sidebar/styles/settings-page.css` (link line), `tests/settings-page.spec.ts`; docs: `docs/user-guide.md`, `docs/antora/modules/ROOT/pages/settings.adoc`, the Antora header partial. No hook bytes, no manifest permission.
