## ADDED Requirements

### Requirement: Container tree on the first visit
The Services tab SHALL show the container tree on its first visit without Refresh, also when it is opened right after the page loads or through Components › Show in Services right after DevTools opens; an empty container list while an app is detected SHALL be read again at the latest with the next 2 s re-pull. Aurelia 1 and Aurelia 2.

#### Scenario: Opened right after page load [e2e]
- **WHEN** on the v2 and the v1 fixture DevTools opens right after the page loads and the user opens Services at once
- **THEN** within 3 s the tree lists "Root container" and the header names the selected container, with no Refresh

#### Scenario: Show in Services right after DevTools opens [e2e]
- **WHEN** on the v2 fixture DevTools opens, the user selects `service-scope` in Components and activates Show in Services as soon as the row exists
- **THEN** the tree lists "Root container" with `service-scope` selected and the header reads "service-scope · <n> services"
