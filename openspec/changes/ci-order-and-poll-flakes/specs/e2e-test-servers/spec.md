## ADDED Requirements

### Requirement: Polls that call the hook wait for it
Because `expect.poll` does not retry when its callback throws, a spec SHALL wait for the full hook (`waitForHook`) before it polls an expression that throws without the hook. After a page reload during a recording, a spec SHALL wait until the panel has resumed the recording and SHALL NOT press Record again.

#### Scenario: Agent tools right after opening the panel [e2e]
- **WHEN** QA runs `agent-tools-devtools` three times with `SLOW=4`
- **THEN** every test passes, and none fails with "reading 'tools'"

#### Scenario: Recording after a reload [e2e]
- **WHEN** QA runs `exclude-rules-devtools` three times on both fixtures
- **THEN** the hook records after the reload without a click on Record
