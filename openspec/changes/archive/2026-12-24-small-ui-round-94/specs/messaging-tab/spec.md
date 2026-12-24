## MODIFIED Requirements

### Requirement: Received by rows
A Received by row SHALL read like a Subscribers row: the subscriber name, `subscribeOnce` or `bound`, then its owner as a link titled "Select <owner> in Components", and a compact Sources button whose title names the subscribe site ("Open onUserSaved in Sources (app.ts:39)"), then a compact Editor button for the same site, both at the right end of the row. Without a Sources target the site SHALL show as muted text.

#### Scenario: Site in the title [unit]
- **WHEN** a delivered subscriber has site `app.ts:39` and a Sources target
- **THEN** its row shows no site text and the Sources title ends with "(app.ts:39)"
