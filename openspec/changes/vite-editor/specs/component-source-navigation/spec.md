## ADDED Requirements

### Requirement: Open through the Vite dev server
With "Dev server (Vite)", Open in editor SHALL ask `<base>__open-in-editor?file=<path>:<line>:<column>` of the page's own origin and show "Sent <file>:<line> to the dev server. Nothing opened? Settings > Editor" for 6 seconds. Another status, an HTML page or no answer SHALL be a failure. Without a project folder the path SHALL be sent as served, without the base. It SHALL need no new permission: only `http://localhost` and `http://127.0.0.1` are asked.

#### Scenario: Sent [unit]
- **WHEN** `counter.ts` line 3 is opened and the server answers 200 with nothing
- **THEN** the request names the file with line and column and the sentence is shown

#### Scenario: Base path [unit]
- **WHEN** the client is `/app/@vite/client` and the file is served as `/app/src/a.ts`
- **THEN** the request goes to `/app/__open-in-editor` and names `src/a.ts`

#### Scenario: No Vite [unit]
- **WHEN** the entry is chosen and the page has no Vite client
- **THEN** no request is sent and the failure is "This page does not come from a Vite dev server."

#### Scenario: Another address [unit]
- **WHEN** the entry is chosen and Vite serves the page over `https`
- **THEN** no request is sent and the failure names the two addresses that can be asked

#### Scenario: Own server [e2e]
- **WHEN** a test server fakes the client and the address and the user presses Editor
- **THEN** that server receives file and line, and no program is started

## MODIFIED Requirements

### Requirement: Editor title names the program
The title of every Editor button SHALL name the program it opens, such as "Open the component class in JetBrains IDEs (Alt+Shift+O)". As long as the user has chosen no editor, it SHALL end with ". Change it in Settings > Editor." A custom URL and the Vite dev server, which picks the editor, read "your editor". An action that is unavailable SHALL keep its reason as the title.

#### Scenario: Nothing chosen [unit]
- **WHEN** no editor is stored and the default is JetBrains IDEs
- **THEN** the title names JetBrains IDEs and Settings > Editor

#### Scenario: Chosen [unit]
- **WHEN** the user chose VS Code
- **THEN** the title reads "Open the component class in VS Code (Alt+Shift+O)"

### Requirement: Open in editor action
Every place that offers Open in Sources (inspector header and Errors rows, Router route detail, Messaging subscriber rows, Timeline event detail) SHALL also offer "Open in editor" with the same availability rules. Without a saved or detected project root (the Vite dev server needs none) the action SHALL stay enabled with the title "Open in editor needs your project folder. Set it in Settings, or let your dev server publish it in com.chrome.devtools.json." and activating it SHALL open Settings at the Project root field.

#### Scenario: No project root [unit]
- **WHEN** the editor is not "Dev server (Vite)" and the inspector menu opens with an empty project root and nothing detected
- **THEN** "Open in editor" has that title and activating it opens Settings at the Project root field

### Requirement: Editor messages name a next step
Open in editor SHALL use these texts: no root "Open in editor needs your project folder. Set it in Settings, or let your dev server publish it in com.chrome.devtools.json."; not found "Could not find this code in the page's scripts. Reload the page with DevTools open, or turn on source maps in your build.".

#### Scenario: No root and nothing detected [unit]
- **WHEN** the editor is not "Dev server (Vite)", the root is empty and no root is detected
- **THEN** the action stays enabled with the no-root title, and activating it opens Settings at the Project root field

### Requirement: Component class on an unbundled dev server
Open in editor for a component class SHALL find the class when the page is served by a Vite dev server (one script per module, inline source maps, `?t=` and `?import` query URLs), on every surface (panel, Elements pane, Sources pane), and SHALL NOT show "Could not find this code in the page's scripts" when the class text is in a served module.

#### Scenario: Vite dev server [e2e]
- **GIVEN** the v2 fixture served by a Vite dev server on port 4193 with a stand-in for `/__open-in-editor`, a project root set, and the panel's custom-scheme opener replaced by a recording stub
- **WHEN** the user presses Open in editor for `user-card` and then for `app`
- **THEN** the stub records one link containing `src/components/user-card.ts` and one containing `src/app.ts`, and the inspector announces "Opened" both times

#### Scenario: After a reload [e2e]
- **WHEN** the page is reloaded with DevTools open and Open in editor runs for `user-card` again
- **THEN** the stub records a link containing `src/components/user-card.ts`

#### Scenario: Measured dev-server shapes [unit]
- **GIVEN** the script list, resource types, module texts and inline map `sources` recorded from the dev server in the design Results
- **WHEN** the locator looks up the `user-card` class text
- **THEN** it returns `src/components/user-card.ts` with the class's line
