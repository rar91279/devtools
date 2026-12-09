## Why

Open in editor opens a component's class; its template is the other half, and the user hunts for the HTML file by hand. Closes backlog #80.

Roadmap feature id: `open-template` (roadmap "Next: round 29", item 6). Dependencies: `lifecycle-hook-classes` first (both touch `inspector-view`, `editor-open.ts` and `locateForEditor`).

## What Changes

- The inspector header's More menu and the Definition section gain **Open template in editor** and **Open template in Sources**.
- Shown only when the template file is found among the page's source-map sources: Aurelia 1 by the view's `viewUrl` (a source whose path ends with it); Aurelia 2 by the `.html` sibling of the located class file, else the one source named `<component-name>.html`.
- Opens at line 1. Hidden when not found (inline templates, apps without source maps): no guessed path. Aurelia 1 first.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-source-navigation`: ADDED "Open the component template", "Template lookup".

## Impact

`src/sidebar/editor-open.ts` (`EditorTarget` `template`), `src/sidebar/sidebar-debug-host.ts` (`locateForEditor`), `src/sidebar/source-locator.ts` (an `.html` lookup), `src/hook` (a `getTemplateInfo(id)` call; v1 half in a `v1-*.ts` module), `src/hook/install.ts`, `src/sidebar/components/inspector-view.ts|html`, unit tests, e2e on both fixtures, guide Components and Settings (editor), Antora `components.adoc`. No permission, dependency or pre-hook byte; not a recording path.
