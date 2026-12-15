## MODIFIED Requirements

### Requirement: Editor settings persistence
The editor choice SHALL be stored as `au-devtools.editor` (`{ preset, template, port?, product? }`) and the project root per inspected page origin as `au-devtools.editor-root.<origin>`, both applied at once and synced through the `storage` event to surfaces inspecting the same origin. A Custom URL without `{path}` or `{relativePath}` SHALL set `aria-invalid` on the field with the title "The template needs {path} or {relativePath}" and SHALL NOT be stored.

#### Scenario: Sync between surfaces
- **WHEN** the project root is set in the panel's settings
- **THEN** the sidebar's settings of the same inspected tab show the same root without reopening DevTools

#### Scenario: Invalid template [unit]
- **WHEN** the user enters `myeditor://open` as the template
- **THEN** the field is invalid with that title and the stored value is unchanged

#### Scenario: Two origins [unit]
- **WHEN** the root `C:\dev\app-a` is saved while inspecting `http://localhost:5173` and `C:\dev\app-b` while inspecting `http://localhost:4181`
- **THEN** Open in editor on each origin sends its own root, and a `storage` event for one origin's key leaves the other surface's root unchanged

#### Scenario: Two apps in two tabs [e2e]
- **WHEN** DevTools is open on the v2 fixture and on the v1 fixture in two tabs, a different root is saved in each, and Open in editor runs for a component in each (editor launch stubbed)
- **THEN** each launch URL starts with that tab's root

## ADDED Requirements

### Requirement: Project root label names the origin
The Editor group's root field SHALL be labelled "Project root for <host>" (the inspected origin without `http://`), and "Project root" when the origin cannot be read; with no readable origin no root SHALL be stored.

#### Scenario: Label [unit]
- **WHEN** Settings opens while inspecting `http://localhost:5173`
- **THEN** the field is labelled "Project root for localhost:5173"

### Requirement: Global root moves to the first origin once
When `au-devtools.editor` still holds a non-empty `root` and the inspected origin has no own root, the first surface that detects Aurelia on its origin SHALL store that root for that origin and remove `root` from `au-devtools.editor`, keeping preset, template, port and product. Reading the settings on a page without Aurelia, or following a source link, SHALL leave the old root in place. Other origins SHALL start without a saved root.

#### Scenario: Migration [unit]
- **GIVEN** `au-devtools.editor` is `{ root: 'C:\dev\app', preset: 'vscode', template: '' }`
- **WHEN** a surface inspecting `https://example.com` (no Aurelia) loads, then one inspecting `http://localhost:5173` detects Aurelia, then one inspecting `http://localhost:4181` detects Aurelia
- **THEN** the first surface shows no root and moves nothing, `au-devtools.editor-root.http://localhost:5173` is `C:\dev\app`, `au-devtools.editor` is `{ preset: 'vscode', template: '' }`, and the second origin has no root and uses its detected folder
