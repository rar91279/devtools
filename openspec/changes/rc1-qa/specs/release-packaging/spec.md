## ADDED Requirements

### Requirement: Release candidate gate
A release candidate SHALL be declared ready only when, on its commit, the unit suite, lint, build, both fixture builds, the full Playwright suite, the Aurelia 1 specs three times, the docs screenshots, the soak check and `openspec validate --specs --strict` pass, the pre-hook is at most 3840 bytes, and the packaged `dist/` contains no test or fixture files.

#### Scenario: RC1 gate [e2e]
- **WHEN** every check above has run on the RC1 commit
- **THEN** the QA report lists each result and the roadmap status line names the commit as RC1 ready only if all passed
