## Why

User request after round 44 (2026-12-14): "apply new button style to all other buttons". Round 44 gave Reveal in Elements, Open in Sources and Open in editor one look (`nav-action`: borderless, icon plus short label, the Components inspector header style). Every other action is still a bordered text button (`text-btn`), a few text `tool-btn`s and the Evaluate `run-btn`, so a toolbar now mixes two looks (for example Messaging: bordered "Pause" and "⊘ Clear" next to borderless "Sources" / "Editor").

Roadmap feature id: `button-style-everywhere` (roadmap "Next: round 45", item 1). Dependencies: none; `action-button-consistency` (archived) built `nav-action`.

## What Changes

- Every action button that is not a nav action takes the `nav-action` look: borderless ghost button, a 12px stroke icon before a short label, muted text that brightens on hover, the selected background when pressed. One shared rule in `src/sidebar/styles/base.css` restyles `.text-btn`; the icon comes from a `data-icon` attribute (a CSS mask, no SVG in the DOM), so the 119 buttons keep their elements, handlers, labels and accessible names.
- The text glyphs in labels ("⊘ Clear", "↻ Reload and profile", "⌖ Select in Components") become icons; the text `tool-btn`s (Clear counts, Expand all, Collapse all) and the Evaluate `run-btn` become `text-btn` with an icon.
- Per-tab CSS that gave these buttons borders or their own sizes goes.
- Exceptions, each with its reason in the design: section and row disclosure headers, items of an open menu, the tab strip, filter chips, inline controls of a text input (Regex, clear ×, ↑/↓, chip ×), inline links in text, and buttons already in the borderless icon look (toolbar icons, row actions, Star, ⋯).
- The static guard test extends: a `<button>` that is neither `nav-action`, a `text-btn` with a known `data-icon`, nor one of the listed exception classes fails, and so does a `.text-btn` border outside the shared rule.

Not built (user): Copy as Markdown, anything that publishes, new permissions, new dependencies.

Aurelia 1: works as before; the change is UI only and the same on both versions.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `ui-theme`: one action button look on every surface.

## Impact

- `src/sidebar/styles/base.css` (the `.text-btn` rule, the icon set as `[data-icon]` masks); `src/panel/tabs/profiler-tab.css`, `timeline-tab.css`, `router-tab.css`, `src/sidebar/styles/sections.css`, `reactivity.css` (per-tab `.text-btn` rules reviewed, borders removed).
- Templates in `src/panel/` (panel-app, components, leak-check, memory, messaging, profiler, profiler-waterfall, resources, router, services, store, timeline), `src/sidebar/components/` (inspector-view, plugin-content, property-list, refresh-button, settings-page, state-notice), `src/sidebar/sidebar-app.html`: a `data-icon` per button, glyphs out of labels.
- Tests: `tests/nav-action-usage.spec.ts` extended (or a sibling `tests/button-look.spec.ts`); unit and e2e that match "⊘ Clear", "↻ Reload…", "⌖ Select…" by text (12 places today).
- Docs: every docs screenshot with a toolbar (`e2e/docs/screenshots.spec.ts`), `docs/team/design-constraints.md` (the button rule), guide and Antora text that names glyphs.
- No change to `manifest.json`, `package.json`, the hook or the pre-hook.
