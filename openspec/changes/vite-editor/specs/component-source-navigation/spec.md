## ADDED Requirements

### Requirement: Open through the Vite dev server
With "Dev server (Vite)", Open in editor SHALL ask `<base>__open-in-editor?file=<path>:<line>:<column>` of the page's own origin and show "Sent <file>:<line> to the dev server. Nothing opened? Settings > Editor" for 6 seconds. Another status, an HTML page or no answer SHALL be a failure. A project folder SHALL NOT be required. It SHALL need no new permission.

#### Scenario: Sent [unit]
- **WHEN** `counter.ts` line 3 is opened and the server answers 200 with nothing
- **THEN** the request names the file with `:3:1` and the sentence is shown

#### Scenario: Base path [unit]
- **WHEN** the client is `/app/@vite/client`
- **THEN** the request goes to `/app/__open-in-editor`

#### Scenario: No Vite [unit]
- **WHEN** the entry is chosen and the page has no Vite client
- **THEN** no request is sent and the failure says so

#### Scenario: Own server [e2e]
- **WHEN** a test server fakes the client and the address and the user presses Editor
- **THEN** that server receives file and line, and no program is started
