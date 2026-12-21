## Context

On HEAD `2f81fe22`.

- `docs/antora/modules/ROOT/nav.adoc`: Overview and installation, Aurelia panel (13 tabs in panel order), Agent tools, Elements pane, Console references, Settings, Keyboard shortcuts, Aurelia 1 support, Troubleshooting and limitations.
- `components.adoc` (591 lines): Component tree, Inspector, Scope chain, Reactivity, Live values and editing, Force a branch, Log changes and pause on change, Sources panel (526), Highlight, picker and reveal (554), Apps in iframes (568).
- `settings.adoc` (346 lines): the settings list, Hide values, Track updates, Show Aurelia in the Performance panel, Record origins, Open in editor (224, with "Open DevTools links in your editor" and "Project folder from your dev server"), Opting out (336).
- `index.adoc`: Install, What the extension does on other pages, Open the inspector, Detection notices, Narrow layouts, Light and dark theme.
- xrefs into moved anchors: `settings.adoc#opting-out`, `#editor`, `#dev-server-folder` (troubleshooting), `components.adoc#_apps_in_iframes` (troubleshooting). Code links: `src/sidebar/components/state-notice.ts` and `settings-page.ts` link `docs/user-guide.md` and `#troubleshooting`.
- `tests/shortcuts.spec.ts` parses the table in `shortcuts.adoc`; `e2e/docs/screenshots.spec.ts` writes images by name.

## Verify first

1. Write `tests/docs-structure.spec.ts` (D4) and see it fail at HEAD (Messaging out of order in the guide; guide Contents and nav differ).
2. List every number in the guide and the Antora pages (versions, ms, counts, sizes, list lengths) with the source it should come from; the table goes into the commit body of the numbers task, with the stale ones marked.
3. Grep the extension and the specs for links into the docs (`user-guide.md#`, `.adoc#`) before moving anchors.

## Decisions

**D1 Nav.**
```
* xref:quick-start.adoc[5-minute introduction]      (item 5)
* xref:index.adoc[Install and open]
* Aurelia panel
** Overview, Components, Services, Resources, Timeline, Messaging, Profiler, Memory, Router, Store, i18n, Validation, Plugins
* Panes and Console
** xref:elements-pane.adoc[Elements pane]
** xref:sources-pane.adoc[Sources pane]
** xref:console.adoc[Console references]
* xref:picker.adoc[Highlight, picker and reveal]
* xref:settings.adoc[Settings]
* xref:open-in-editor.adoc[Open in editor]
* xref:agent-tools.adoc[Agent tools (experimental)]
* xref:shortcuts.adoc[Keyboard shortcuts]
* xref:aurelia-1.adoc[Aurelia 1 support]
* xref:troubleshooting.adoc[Troubleshooting and limitations]
```
If item 5 is not done yet, the first line is added by item 5.

**D2 Move, do not rewrite.** Sections move with their text and keep their anchor ids (`[#editor]`, `[#dev-server-folder]`, `[#opting-out]`); xrefs change only their page. Rewriting is limited to removing duplicates and fixing stale facts.

**D3 Guide mirrors the nav.** `docs/user-guide.md` uses the same top-level sections in the same order with the same names; "Sources panel" becomes "Sources pane"; "Narrow layouts" stays under Install and open, as on the Antora index. `## Troubleshooting` keeps its anchor. Anchors that README links (`#aurelia-1-differences`, `#known-limitations`, `#plugin-api-experimental`) stay, or README changes in the same commit.

**D4 Structure check.** `tests/docs-structure.spec.ts` reads `nav.adoc` and `docs/user-guide.md`: (a) the nav's page titles, in order, equal the guide's `##` headings in order (a small map for the two places where the guide adds "tab" to a tab name); (b) the panel tabs appear in the order of `TABS` in `src/panel/panel-app.ts`; (c) every `xref:` in the pages points at an existing page and, with `#`, at an anchor or section id that exists there. File reads only.

**D5 Duplicates and stale text.** A fact lives on the page of its topic; other pages link to it. Known: the install steps (README and index), the tab list (README, index, guide intro), the Opting out text (README, settings, guide). Stale facts are fixed against the code or the manifest, not the docs' own earlier wording.

## Not done

- New screenshots (QA's run). Images keep their names; a moved section takes its image along.
- Rewriting each tab page's prose: only duplicates, stale facts and moves.
