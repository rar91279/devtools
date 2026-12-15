## ADDED Requirements

### Requirement: DevTools links use the JetBrains link when the IDE has no open-file service
When a JetBrains IDE answers `/api/about` with 2xx and the file request with 403 or 404, the DevTools link handler SHALL hand `jetbrains://<tool>/navigate/reference?project=<project folder name>&path=<relative path>:<line>:<column>` to the inspected-tab opener and report the link as opened in the editor. When the opener fails, it SHALL reveal the link in Sources. Tests SHALL stub `fetch` and the opener.

#### Scenario: WebStorm 2026.3 without the plugin [unit]
- **WHEN** the stubbed IDE answers `/api/about` 200 with WebStorm and `/api/file` 404, and the handler gets `http://localhost:4173/src/main.ts` line 5 column 2
- **THEN** the opener receives `jetbrains://web-storm/navigate/reference?project=app&path=src/main.ts:4:1` once and `openResource` is not called

#### Scenario: Link cannot be handed over [unit]
- **WHEN** the IDE has no open-file service and the opener fails
- **THEN** `openResource` is called once
