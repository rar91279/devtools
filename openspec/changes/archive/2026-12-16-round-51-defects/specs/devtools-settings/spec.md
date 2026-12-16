## ADDED Requirements

### Requirement: Project root and stars survive a reload
After the inspected page navigates, every surface SHALL keep the last known origin while the page URL cannot be read and SHALL read it again every 200 ms for up to 2 s. Only a successful read SHALL change the origin whose project root and stars are used. Aurelia 1 and Aurelia 2.

#### Scenario: Read fails during the reload [unit]
- **GIVEN** the root `C:\dev\app` is saved for `http://localhost:5173` and `user-card` is starred
- **WHEN** the page navigates and the URL read fails twice before it answers `http://localhost:5173/`
- **THEN** the editor origin is never null, the root stays `C:\dev\app` and the Star button stays

#### Scenario: Navigation to another origin [unit]
- **WHEN** the page navigates and the URL read answers `http://localhost:4181/` after one failure
- **THEN** the root and stars of `http://localhost:4181` are used

#### Scenario: Open in editor after a reload [e2e]
- **WHEN** a root is set on the v2 dev-server fixture, the page is reloaded with the panel open and Open in editor runs for `user-card` and `app` (launch stubbed)
- **THEN** both launch URLs start with the saved root and no project-folder prompt is shown
