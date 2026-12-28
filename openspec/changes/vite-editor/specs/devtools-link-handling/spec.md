## ADDED Requirements

### Requirement: DevTools links through the Vite dev server
When the editor in use is "Dev server (Vite)", also as the default, a DevTools link SHALL be sent to `/__open-in-editor` of the page's Vite dev server as Open in editor does, without a project folder. When the page has no such server or the server does not take the file, the link SHALL be revealed in Sources.

#### Scenario: Nothing chosen on a Vite page [unit]
- **WHEN** nothing is stored, no project folder is known and Vite serves the page
- **THEN** the link is sent to the dev server and `openResource` is not called

#### Scenario: Not taken [unit]
- **WHEN** the dev server answers 404
- **THEN** `openResource` is called once
