## Why
The user: "Overview page could be much more modern praising Aurelia more (Logo, links ...) and give more info about current app under inspection", with more freedom of style on this page only. Today it is almost empty at every width. Feature: Overview tab, round 94 item 11. Depends on: `problems-tab`.

## What Changes
- A header with the Aurelia logo, "Aurelia 2" and one sentence, links to the home page, docs, GitHub and the community, and a box with the exact version and "Vite dev server".
- Per app: its name, the page address, tiles for Components, Routes, Store and Problems that open their tab, and facts below.
- The page draws at once; installed versions fill in when they arrive.

Aurelia 1: the same, with the Aurelia 1 docs and repository.

## Capabilities
### Modified Capabilities
- `overview-tab`, `ui-theme`.

## Impact
`overview-tab.*`, `docs-url.ts`, `sidebar-debug-host.ts` (hand out `vite`), design-constraints.md. 0 hook bytes.
