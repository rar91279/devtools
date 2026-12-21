## ADDED Requirements

### Requirement: Not observed and dirty-checked chain rows
A Reactivity row whose property is not observed or is dirty-checked SHALL show the same dotted mark and title on its name as the Properties row (component-inspector "Not observed and dirty-checked marks"), decided the same way without creating an observer. Aurelia 1 and Aurelia 2.

#### Scenario: Chain whose observer lost its subscribers [unit]
- **GIVEN** a v2 component with a `note` chain (read by a `@watch('note')` string) whose `$observers.note` has no subscriber
- **WHEN** its data flow is built
- **THEN** the `note` chain has `observe: 'none'`, `$observers` is unchanged, and the rendered row name has the not-observed title
