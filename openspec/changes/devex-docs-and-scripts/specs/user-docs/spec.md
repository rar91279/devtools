## ADDED Requirements

### Requirement: Agent set-up flags
The user guide's agent set-up SHALL give the Chrome flags (`--remote-debugging-port=9222` with `--user-data-dir=<folder>`, the extension loaded in that profile) apart from the chrome-devtools-mcp flags (`--browserUrl`, `--categoryExperimentalThirdParty=true`), and one ready MCP config snippet.

#### Scenario: Guide text [unit]
- **WHEN** the agent set-up section is read
- **THEN** `--browserUrl` appears only in the MCP part and `--user-data-dir` in the Chrome part

### Requirement: Detection troubleshooting
Troubleshooting SHALL say what detection needs (Aurelia 2: the `$au` property on the host; Aurelia 1: an `aurelia-app` host or `window.aurelia`) and what to check when a production build is not found: an opt-out flag left on, or a custom bootstrap without a host. The notice text SHALL stay as it is.

#### Scenario: Guide text [unit]
- **WHEN** Troubleshooting is read
- **THEN** it names `$au` and `aurelia-app` under the production build entry
