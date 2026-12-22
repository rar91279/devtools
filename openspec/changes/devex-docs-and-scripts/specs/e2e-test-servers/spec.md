## ADDED Requirements

### Requirement: Headed scripts show the browser
`test:e2e:headed` and `test:e2e:debug` SHALL set `HEADED=1`, so Chrome runs in a visible window. `e2e:soak` SHALL select its spec by name, not by file path.

#### Scenario: Scripts [unit]
- **WHEN** `package.json` is read
- **THEN** both scripts contain `HEADED=1`, and `e2e:soak` passes `soak` and no `e2e/tests/` path

### Requirement: Opt-in switches are documented
`e2e/README.md` SHALL list every opt-in environment switch the e2e specs read, with what it measures, its bar and how long it takes, plus the fixture ports and `HEADED`.

#### Scenario: Every switch listed [unit]
- **WHEN** the switches read in `e2e/tests` are collected
- **THEN** each appears in `e2e/README.md`
