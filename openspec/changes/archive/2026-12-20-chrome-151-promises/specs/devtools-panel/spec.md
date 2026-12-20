## ADDED Requirements

### Requirement: Callback form of the DevTools APIs
The DevTools page, the panel host and the resource reader SHALL call `chrome.devtools.inspectedWindow.eval`, `getResources` and `Resource.getContent` in their callback form. In Chromium 151 the Promise form of `eval` resolves the bare value and drops the code of a DevTools error (`E_NOTFOUND`). A page exception or a missing frame SHALL reach the caller with its `exceptionInfo`.

#### Scenario: Missing frame [unit]
- **WHEN** an eval in a frame answers its callback with `undefined` and `{ isError: true, code: 'E_NOTFOUND' }`
- **THEN** the frame is marked gone

#### Scenario: Panel works on Chrome 151 [e2e]
- **WHEN** the full e2e suite runs on Chromium 151
- **THEN** it passes as before the change
