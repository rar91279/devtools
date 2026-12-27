## ADDED Requirements

### Requirement: The click behind an action without a recording
While the Timeline does not record, an action SHALL carry the event that ran when it was dispatched, and "Dispatched from" SHALL read "<event> → <method>() in <component>", or "<event> → dispatch <action> in <component>" for a dispatch in a template, with the component as a link. It SHALL replace the sentence about framework code and the one that asks to record. Messaging SHALL do the same under "Published from". Aurelia 1 and Aurelia 2.

#### Scenario: Dispatch in a template [unit]
- **WHEN** nothing records and a click in `basket` dispatches `removeLine` from its template
- **THEN** the section reads "click → dispatch removeLine in basket" and neither other sentence shows

#### Scenario: No event [unit]
- **WHEN** an action is dispatched from a timer
- **THEN** the section reads as before

#### Scenario: In Chrome [e2e]
- **WHEN** nothing records and the user clicks a button that dispatches or publishes, on both fixtures
- **THEN** Store and Messaging name the click and the component
