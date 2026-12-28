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
