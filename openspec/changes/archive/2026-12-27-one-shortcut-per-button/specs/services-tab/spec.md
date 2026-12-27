## MODIFIED Requirements

### Requirement: Open the service class
The Services detail header SHALL show "Open <name> in Sources" (title "Open the <name> class in Sources (Alt+O)") and "Open <name> in editor" (title "Open the <name> class in <program> (Alt+Shift+O)"). Open in Sources SHALL reveal the registration's class or factory function in Sources (`inspect()`, so the workspace or original file opens); Open in editor SHALL open the same function's file and line, with no name fallback.

#### Scenario: Service class in Sources [e2e]
- **WHEN** the user selects the fixture's `ScopedCounter` registration and activates "Open ScopedCounter in Sources"
- **THEN** Sources shows a file ending in `src/services.ts`
