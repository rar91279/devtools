## MODIFIED Requirements

### Requirement: Headed scripts show the browser
`test:e2e:headed` and `test:e2e:debug` SHALL set `HEADED=1`, so Chrome runs in a visible window. `e2e:soak` SHALL select its spec by name, not by file path. Every `package.json` script and CI workflow step that runs a package binary SHALL use `bun x`, never `bunx`, so the scripts run on a Windows Bun install without the `bunx` shim.

#### Scenario: Scripts [unit]
- **WHEN** `package.json` is read
- **THEN** both scripts contain `HEADED=1`, and `e2e:soak` passes `soak` and no `e2e/tests/` path

#### Scenario: No bunx [unit]
- **WHEN** `package.json` scripts and `.github/workflows/*.yml` are read
- **THEN** none contains `bunx`
