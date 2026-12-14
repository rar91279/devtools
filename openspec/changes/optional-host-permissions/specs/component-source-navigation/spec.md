## ADDED Requirements

### Requirement: Access to other sites is asked on use
Open in editor, Open in Sources and Open template SHALL ask Chrome for access to the inspected frame's origin with `chrome.permissions.request`, from the click and before any other awaited step, when that origin is not `http://localhost` or `http://127.0.0.1`. The open SHALL continue whatever the answer. The DevTools link handler SHALL never ask.

#### Scenario: Other host [unit]
- **WHEN** the inspected page is `https://shop.example/app` and the user activates Open in editor
- **THEN** `chrome.permissions.request` is called with `{ origins: ['https://shop.example/*'] }` in the same task as the click

#### Scenario: Local page [unit]
- **WHEN** the inspected page is `http://localhost:4173/`
- **THEN** `chrome.permissions.request` is not called

#### Scenario: Sources found after a grant [e2e]
- **GIVEN** the v2 fixture is opened as `http://aurelia.test:4173/` and access to it is granted in the test profile
- **WHEN** Open in editor (test URL template) and Open template run on `user-card`, and Open in Sources runs on the `counter:changed` page subscriber in Messaging
- **THEN** the opened URL contains `src/components/user-card.ts`, the template opens `user-card.html`, and Sources shows the original subscriber file, as on localhost

### Requirement: Notices for missing site access
When a source map cannot be read because access to its origin is not allowed, the action SHALL show a notice naming the host and SHALL keep the panel working. A map on another origin than the page SHALL offer "Allow <host>", which asks for that origin and repeats the open. The exact texts are in the scenarios.

#### Scenario: Declined [unit]
- **WHEN** `chrome.permissions.request` answers `false` and the map fetch fails
- **THEN** "Access to <host> is not allowed, so the source map could not be read. Allow it in Chrome's extension settings or with Open again." is shown, and selecting another component and the other tabs still work

#### Scenario: File page [unit]
- **WHEN** access to `file:///*` is declined for a `file:` page
- **THEN** the notice also names Chrome's "Allow access to file URLs"

#### Scenario: Map on a CDN [unit]
- **GIVEN** the page's origin is granted and the map is on `https://cdn.example`, not granted
- **WHEN** Open in editor runs
- **THEN** "Allow reading source maps from cdn.example to open the original file." is shown with the button "Allow cdn.example", and activating it asks for `https://cdn.example/*` and opens the file after a grant

#### Scenario: Declined in DevTools [e2e]
- **GIVEN** the v2 fixture is opened as `http://aurelia.test:4173/` without access
- **WHEN** Open in editor runs on `user-card` and the request is declined
- **THEN** the declined notice is shown and the Components tree and inspector keep working
