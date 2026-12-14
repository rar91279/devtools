## ADDED Requirements

### Requirement: Sources on other sites need no grant
Open in editor, Open template and Open in Sources SHALL find the original files on a page served from a host outside `host_permissions` with no optional host permission granted, because Chrome counts the content scripts' `<all_urls>` match as site access for the extension pages. The extension SHALL NOT call `chrome.permissions.request`.

#### Scenario: Sources found on another host [e2e]
- **GIVEN** the fixtures are opened as `http://aurelia.test:<port>/` and `chrome.permissions.contains` answers `false` for `http://aurelia.test/*`
- **WHEN** Open in editor runs on the `attached` hook of the Aurelia 1 `message-log`, Open in editor and Open template run on the Aurelia 2 `user-card`, and Open in Sources runs on the `counter:changed` page subscriber in Messaging
- **THEN** the opened URLs name `src/components/message-log.js` (line 11), `src/components/user-card.ts` and `src/components/user-card.html`, and Sources shows `about-page.ts` at `onCounterChanged`, as on localhost
