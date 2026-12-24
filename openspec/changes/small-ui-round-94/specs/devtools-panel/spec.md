## ADDED Requirements

### Requirement: One order for Sources and Editor
Wherever a row, detail or menu offers both, Sources SHALL come directly before Editor, inside `open-actions` after the actions that stay in the panel. A unit test SHALL read every template for it. A place that offers only Sources SHALL have a reason in its spec.

#### Scenario: Every template [unit]
- **WHEN** the templates are read
- **THEN** each Editor action follows the Sources action of the same subject
