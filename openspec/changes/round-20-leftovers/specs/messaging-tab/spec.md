## MODIFIED Requirements

### Requirement: Aurelia 1
On an Aurelia 1 page the tab SHALL work as on Aurelia 2, with no version notice.

#### Scenario: v1 app (unit)
- **WHEN** the tab is shown for an Aurelia 1 app
- **THEN** no notice is shown and the snapshot is read

#### Scenario: v1 fixture (e2e)
- **WHEN** + is clicked on the Aurelia 1 fixture with Messages shown
- **THEN** a `counter:changed` row appears, delivered to the named subscriber `onCounterChanged`

## ADDED Requirements

### Requirement: No stale version notice
The Messaging tab SHALL NOT say that it supports only Aurelia 2 and SHALL NOT show "Not supported in this version". Any error answer of the hook's messaging snapshot, `{ error: 'unsupported' }` included, SHALL show the tab's existing error state with Retry.

#### Scenario: Unsupported answer [unit]
- **WHEN** the hook answers the messaging snapshot with `{ error: 'unsupported' }`
- **THEN** the tab shows its error state with Retry and no text contains "Not supported in this version" or "supports Aurelia 2"
