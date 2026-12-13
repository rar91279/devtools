## ADDED Requirements

### Requirement: Detection only from the inspected tab
The devtools page SHALL accept an Aurelia detection message only when it comes from the top frame of the inspected tab (`sender.tab.id` equals `chrome.devtools.inspectedWindow.tabId`).

#### Scenario: Other tab reports Aurelia [unit]
- **WHEN** a detection message with `version: 2` arrives from a tab whose id is not the inspected tab's
- **THEN** no eval runs and the detection state is unchanged

### Requirement: Detected version is a number in the eval
The devtools page SHALL write the detected version into the inspected page as `1`, `2` or `null`, never as text taken from the message.

#### Scenario: Version with code [unit]
- **WHEN** a detection message from the inspected tab carries `version: '2;alert(1)'`
- **THEN** the evaluated expression sets the version to `null` and contains no `alert`
