## ADDED Requirements

### Requirement: Connections from other tabs do not re-install the hook
The DevTools page SHALL re-run the hook install on a `chrome.runtime.onConnect` port only when `port.sender.tab.id` is the inspected tab. A port from another tab, or without a tab, SHALL cause no eval in the inspected page.

#### Scenario: Port from another tab [unit]
- **WHEN** a port connects whose `sender.tab.id` is not `chrome.devtools.inspectedWindow.tabId`
- **THEN** `chrome.devtools.inspectedWindow.eval` is not called

#### Scenario: Port from the inspected tab [unit]
- **WHEN** a port connects from an iframe of the inspected tab
- **THEN** the hook presence check runs in the active frames as before
