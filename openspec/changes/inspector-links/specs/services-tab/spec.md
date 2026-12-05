## MODIFIED Requirements

### Requirement: Open the service class
The Services detail header SHALL show, after the service name, two icon buttons: `aria-label` "Open <name> in Sources" with title "Open the <name> class in Sources", and `aria-label` "Open <name> in editor" with title "Open the <name> class in your editor". Open in Sources SHALL reveal the registration's class or factory function in Sources (`inspect()`, so the workspace or original file opens); Open in editor SHALL open the same function's file and line, with no name fallback.

#### Scenario: Service class in Sources [e2e]
- **WHEN** the user selects the fixture's `ScopedCounter` registration and activates "Open ScopedCounter in Sources"
- **THEN** Sources shows a file ending in `src/services.ts`

### Requirement: Service class buttons without a class
A registration with no class SHALL announce "<name> is registered as a value, so there is no class to open.". When Open in editor is not set up, its button SHALL carry the editor's unavailable reason as everywhere.

#### Scenario: Value registration [unit]
- **WHEN** `getServiceSource` returns `{ error: 'no-class' }` for `AppConfig`
- **THEN** "AppConfig is registered as a value, so there is no class to open." is announced

#### Scenario: Editor target [unit]
- **WHEN** the user activates "Open ScopedCounter in editor" with a project root set
- **THEN** the debug host's `openInEditor` receives `{ kind: 'service', containerId, name: 'ScopedCounter' }`
