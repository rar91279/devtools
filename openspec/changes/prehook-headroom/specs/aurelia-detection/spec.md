## MODIFIED Requirements

### Requirement: Detection globals live in the page world
The detected version and detection state (`__AURELIA_DEVTOOLS_DETECTED_VERSION__`, `__AURELIA_DEVTOOLS_DETECTION_STATE__`) SHALL be readable from the page's MAIN world, which is where DevTools evaluations and `page.evaluate` run. These two SHALL be the only detection globals: the extension SHALL NOT write or read `__AURELIA_DEVTOOLS_VERSION__`. Readers SHALL take the hook's `version` first and `__AURELIA_DEVTOOLS_DETECTED_VERSION__` before the hook exists.

#### Scenario: Version readable via page.evaluate
- **WHEN** the fixture app has started
- **THEN** `page.evaluate(() => window.__AURELIA_DEVTOOLS_DETECTED_VERSION__)` returns 2 and the detection state is `detected`

#### Scenario: No third version global
- **WHEN** the fixture app has started and DevTools with the Aurelia panel is open
- **THEN** `page.evaluate(() => '__AURELIA_DEVTOOLS_VERSION__' in window)` returns false
