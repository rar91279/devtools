## MODIFIED Requirements

### Requirement: Agent set-up flags
The Agent tools page SHALL give one ready MCP config block for the way that the real-client test uses, the steps before the first question, and one check that it works. Where a step belongs to Chrome and another to chrome-devtools-mcp, they SHALL stand apart, with every flag in the part it belongs to. It SHALL say how to turn off the client's usage statistics.

#### Scenario: Guide text [unit]
- **WHEN** the set-up section is read
- **THEN** it holds exactly one JSON block, that block parses, its flags are those of the real-client test, and `--user-data-dir` appears only in the Chrome part

## ADDED Requirements

### Requirement: Text and skill for agents
The docs SHALL offer a text of at most 10 lines for the AGENTS.md of an app and one skill file of at most 60 lines for the debugging loop. Both SHALL name only tools, actions and areas that exist.

#### Scenario: Nothing stale [unit]
- **WHEN** the docs, the AGENTS.md text and the skill are read
- **THEN** every `aurelia_*` name, action and area in them is in the discovery answer

### Requirement: Limits said plainly
The Agent tools page SHALL say that an agent which controls Chrome can run any script in the page, that the setting prevents accidents only, and that Hide values covers the answers of our tools only.

#### Scenario: Limits [unit]
- **WHEN** the page is read
- **THEN** it holds these three statements
