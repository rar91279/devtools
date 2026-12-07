## REMOVED Requirements

### Requirement: Aurelia 1 chips
**Reason**: Aurelia 1 records DOM events (`aurelia1-events-layer`).
**Migration**: None; see "Aurelia 1 Events chip".

## MODIFIED Requirements

### Requirement: Timeline empty text
With no rows, the Timeline SHALL say "Press Record, use the app, then press Stop. Events, messages and navigations show up here." on Aurelia 1 and Aurelia 2.

#### Scenario: v2 empty [unit]
- **WHEN** the Timeline opens without rows on Aurelia 2
- **THEN** the first sentence is shown

#### Scenario: v1 empty [unit]
- **WHEN** the Timeline opens without rows on Aurelia 1
- **THEN** the same text is shown

## ADDED Requirements

### Requirement: Aurelia 1 Events chip
On Aurelia 1 the Layers toolbar SHALL show the same chips as on Aurelia 2, Events included, and no version note.

#### Scenario: v1 chips [e2e]
- **WHEN** the Timeline opens on the v1 fixture
- **THEN** the Layers toolbar has the chips Events, Messages, Navigation, Errors and Warnings
