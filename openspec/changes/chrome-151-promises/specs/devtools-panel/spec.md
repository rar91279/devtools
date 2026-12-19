## ADDED Requirements

### Requirement: Promise forms of the DevTools APIs
The DevTools page, the panel host and the resource reader SHALL call `chrome.devtools.inspectedWindow.eval`, `getResources` and `Resource.getContent` in their Promise form (Chrome 151), and SHALL keep the callback form only for APIs whose Promise form needs a later Chrome (`panels.create`, `createSidebarPane`, `panels.openResource`). A page exception or a missing frame SHALL reach the caller as it did with the callback form.

#### Scenario: Eval answers through the promise [unit]
- **WHEN** the host reads a hook method and the mocked `eval`, called without a callback, resolves `{ result: 1, exceptionInfo: undefined }`
- **THEN** the read resolves with 1

#### Scenario: Missing frame [unit]
- **WHEN** an eval in a frame resolves `{ result: undefined, exceptionInfo: { isError: true, code: 'E_NOTFOUND' } }`
- **THEN** the frame is marked gone, as with the callback form

#### Scenario: Panel works on Chrome 151 [e2e]
- **WHEN** the full e2e suite runs on Chromium 151
- **THEN** it passes as before the change
