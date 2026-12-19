## MODIFIED Requirements

### Requirement: Fallback when a tab is left out
A remembered or requested tab that is left out SHALL fall back to Overview. When an active tab goes because the page has no plugin panel, router, store, i18n or validation, Overview SHALL be selected and "<Tab> tab closed: no <thing> on this page" announced ("Plugins tab closed: no plugin panels on this page", "Router tab closed: no router on this page", "Store tab closed: no store on this page", "i18n tab closed: no i18n on this page", "Validation tab closed: no validation on this page").

#### Scenario: Last plugin goes [unit]
- **WHEN** Plugins is active and the last plugin panel unregisters while the page has no i18n and no validation
- **THEN** Overview is selected and the announcement is made

#### Scenario: Store remembered on a page without a store [unit]
- **WHEN** the remembered tab is Store and `getApps()` reports no store
- **THEN** Overview is selected and "Store tab closed: no store on this page" is announced

#### Scenario: i18n goes [unit]
- **WHEN** i18n is active and a new document loads whose `getPlugins()` lists no `au:i18n`
- **THEN** Overview is selected and "i18n tab closed: no i18n on this page" is announced

#### Scenario: Remembered plugin tab [unit]
- **WHEN** the remembered tab is `validation` and the page has no validation
- **THEN** Overview is selected
