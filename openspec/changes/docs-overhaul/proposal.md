## Why

Round 80 item 4 (user, 2026-12-21: "Docs overhaul"). The guide grew one round at a time and now disagrees with the product and with itself. Checked on HEAD `2f81fe22`:

- `docs/user-guide.md` (3,531 lines) orders the tabs Overview, Components, Services, Resources, Timeline, Profiler, Memory, Router, Store, Messaging, i18n, Validation; the panel (`src/panel/panel-app.ts`) and the Antora nav put Messaging right after Timeline.
- One page holds several topics: `components.adoc` also covers the Sources pane, Highlight, picker and reveal, and Apps in iframes; `settings.adoc` also covers Open in editor (about 110 lines with its two sub-sections) and Opting out, which is not a setting.
- The guide's Contents list and the Antora nav are kept by hand and differ in grouping (Console references, Sources pane).
- Numbers are not checked against the code (versions, minimum Chrome, Edge and Bun versions, buffer sizes, list lengths); `README.md` still says "Release candidate: 2.0.0-rc.1" while `package.json` is `2.0.0-rc.2` (README is item 5's file).

## What Changes

- One topic per Antora page, nav in the order a developer meets things: Get started (the 5-minute introduction from item 5, then Install and open), the Aurelia panel tabs in panel order, Panes and Console (Elements pane, Sources pane, Console references), Page highlight and picker, Settings, Open in editor, Agent tools (experimental), Keyboard shortcuts, Aurelia 1 support, Troubleshooting and limitations.
- New pages split out with their text moved, not rewritten: `sources-pane.adoc`, `picker.adoc` (Highlight, picker and reveal), `open-in-editor.adoc`. Opting out moves to the Install page next to "What the extension does on other pages"; Apps in iframes moves to the Install and open page ("Open the inspector").
- `docs/user-guide.md` follows the same order and section names; its Contents list matches the nav one to one. The `#troubleshooting` anchor stays (the extension links to it).
- Remove duplicate text (keep it where the topic lives, link from elsewhere) and outdated text; check every number in the docs against its source constant or the manifest and fix the stale ones.
- No screenshots are taken (QA's run); image names stay, so the docs screenshot spec keeps working.

## Capabilities

### New Capabilities
- `user-docs`: structure and sync of the user guide and the Antora site.

### Modified Capabilities
(none)

## Impact

`docs/user-guide.md`, `docs/antora/modules/ROOT/nav.adoc`, every page under `docs/antora/modules/ROOT/pages/` (xrefs to moved anchors), new `sources-pane.adoc`, `picker.adoc`, `open-in-editor.adoc`; a docs unit check `tests/docs-structure.spec.ts`. `shortcuts.adoc`'s table is not touched (`tests/shortcuts.spec.ts` reads it). No product code, 0 hook bytes. UX noise check (applies to docs too): no new text beyond what moves; each page answers one question.
