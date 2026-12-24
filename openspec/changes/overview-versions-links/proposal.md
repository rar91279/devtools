## Why
User request, 2026-12-24: the Overview still shows no library versions and no links to the Aurelia home page and docs, unlike the Vue DevTools overview. Vue sets `app.version` at runtime; no built Aurelia package holds its version, and `aurelia-package-versions` (round 90) reads it only from script URLs that name it, which a Vite dev server never has. So most developers see nothing.

## What Changes
- On a Vite dev server the extension asks for the `package.json` of the Aurelia packages the page uses. Overview, the Settings footer and the Plugins detail show the result.
- Each app header always shows "Aurelia 1" or "Aurelia 2", with the exact version when known, else the reason in the tooltip.
- A "Libraries" row lists the other packages and sets a differing Aurelia 2 version apart.
- The Overview ends with links to the Aurelia home page and docs.

Aurelia 1: all of it applies; its packages have versions of their own, so none is marked as differing.

## Capabilities
### Modified Capabilities
- `overview-tab`: version always shown, Libraries row, links.
- `devtools-settings`: installed versions as a second proof.
- `plugin-ui`: the tooltip of an installed version.

## Impact
`src/shared/package-versions.ts`, `src/shared/docs-url.ts`, `src/sidebar/sidebar-debug-host.ts`, `src/panel/tabs/overview-tab.*`. 0 hook bytes, no new permission.
