# Design

## Context

HEAD `6ef4acb` (product code as `bc19273`; names binding, lines not). Open in editor locates a function's text in page scripts (`sidebar-debug-host.ts` `locateForEditor` :1222-1240) or, for a component, falls back to `locator.byName` over source-map `sources` (`source-locator.ts` `byName` :82-). `@aurelia/plugin-conventions` returns a source map with the HTML as `sourcesContent` for each `.html` module (`preprocessHtmlTemplate` returns `{ code, map }`), so a Vite-built v2 app's template is a source-map source. Aurelia 1 knows each view's URL (`viewUrl`, read in `profiler.ts:308`). `EditorTarget` (`editor-open.ts:5-13`). The header's Open in editor entries: `inspector-view.html:60-86`.

## Decisions

**D1 First task decides the v1 half.** In real DevTools on both fixtures (production builds the e2e serves), list the source-map sources the locator sees and record whether `user-card.html` (v2) and the v1 `user-card` view are among them. If the v1 bundle keeps no view file as a map source, the v1 half is cut, the entries stay hidden on Aurelia 1 and the guide says so.

**D2 Hook.** `getTemplateInfo(id)` returns `{ viewUrl }` on Aurelia 1 (the behaviour's view factory or the controller view's resources' `viewUrl`; the v1 reading lives in a `v1-*.ts` module, R16-5) and `{ name }` on Aurelia 2 (the definition name; `null` when the definition has an inline `template` string and no module source can be told apart). Read only; inside `try`.

**D3 Lookup.** `SourceLocator` gains `templateFor({ viewUrl?, name, classPath? })`: Aurelia 1, a source whose path ends with `/` + `viewUrl` (exactly one, else none); Aurelia 2, the source equal to the located class path with its extension replaced by `.html`, else the only source whose file name is `<name>.html`; none otherwise (ASK USER default: hidden, no guessed path).

**D4 Target and UI.** `EditorTarget` gains `{ kind: 'template'; id: string; componentName?: string }`; `locateForEditor` resolves it through D2 and D3 to a located file at line 1, then follows the existing open and message paths (Sources and editor). The inspector asks once per selection whether a template is found; the two entries sit next to the existing Open in Sources and Open in editor in the More menu and in the Definition section's `open-actions`, hidden when not found.

## Risks

Depends on source maps carrying the HTML; D1 decides before any code. A project with two components of the same name and no class file found gets no entry (unit-pinned), never the wrong file.

## Build notes (2026-12-09)

- **D1 result.** Map sources, read from the fixture builds and a Vite dev server: the v2 dev server serves `user-card.html` as a module whose map source is `user-card.html`. Both v2 builds (`dist`, `dist-prod`) list `src/components/user-card.$au.ts`, the Aurelia Vite plugin's build name for the `.html` module (its `load` reads `id.replace('.$au.ts', '.html')`), whose source text holds the template string. The v1 webpack build (`asset/source` views) lists no `.html` at all. So the v1 half is cut: the entries stay hidden there, and the guide says why.
- **D2 dropped.** No hook call: the panel already has the component name, and the class path comes from the existing class lookup (`locateForEditor` with a `component` target). No hook, pre-hook or `install.ts` change.
- **D3 as built.** `SourceLocator.templateFor(classFile, name)` takes a source ending in `.html` or `.$au.ts`, the class file's sibling first, else the only one named `<name>`. A `.$au.ts` source counts as its `.html` file: Sources opens the `.$au.ts` URL (what DevTools has), the editor the `.html` path (the file on disk). This is the plugin's fixed naming rule, not a guess.
- **D4 as built.** `EditorTarget` `{ kind: 'template'; file }` carries the found file, so the editor open asks the page nothing. `SidebarDebugHost.findTemplate(id, name)` and `openTemplateInSources(url)` (line 1). The Definition section has a Template row (file name, Open in Sources and Open in editor in `open-actions`), as the header has no Definition-level actions to sit next to. The More menu items are not narrow-only.
- **Cost.** At most one class lookup per selected component, started only when More actions opens or Definition is open, never for a custom attribute, since the first lookup fetches every page script and its source map (one eval plus searches in the cached script texts and maps the locator already keeps); no recording path.
