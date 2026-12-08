## MODIFIED Requirements

### Requirement: One name per action
Every jump to a component SHALL be labelled "Select in Components"; every jump to another Aurelia tab "Show in <Tab>"; the inspector's More actions item SHALL read "Show in Services" and a dependency's name link SHALL carry the title "Show <name> in Services". New copy SHALL follow the glossary in `docs/team/design-constraints.md` §10 Words.

#### Scenario: Profiler and Messaging use the same words [unit]
- **WHEN** the Profiler detail and a Messaging subscriber detail are rendered
- **THEN** both buttons read "Select in Components"
