## ADDED Requirements

### Requirement: Child aggregator groups in Subscribers
Subscribers SHALL show, under each app's root aggregator, one group per listed child aggregator labelled "<owner> event aggregator" with its channels and message types; its listener rows SHALL offer the same actions as the root's. A Messages row from a child aggregator SHALL read "<channel> on <owner>".

#### Scenario: Service scope in Chrome [e2e]
- **WHEN** on each fixture the user opens Messaging › Subscribers and presses "Ping scope" on the page
- **THEN** "service-scope event aggregator" › `scope:ping` lists 1 listener whose Log to console and Open in Sources work, Messages shows "scope:ping on service-scope" received by 1, and the app aggregator's `counter:changed` rows are unchanged

### Requirement: Publish on a chosen aggregator
When the app has listed child aggregators, the Publish editor SHALL show a select "Publish on" with the app's root aggregator first and preselected, then each child aggregator by "<owner> event aggregator", and SHALL publish through the chosen one; without child aggregators it SHALL show no select.

#### Scenario: Select order [unit]
- **WHEN** the Publish editor opens for an app with one child aggregator
- **THEN** the select lists the root aggregator first and selected, then "service-scope event aggregator"

#### Scenario: Publish on the child in Chrome [e2e]
- **WHEN** on each fixture the user publishes `{}` on `scope:ping` with "service-scope event aggregator" chosen
- **THEN** the page's ping count rises, the root channel's published count does not, and the log row reads "on service-scope"
