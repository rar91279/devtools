## MODIFIED Requirements

### Requirement: Section count slots
Every section header SHALL show its count or state word in parentheses directly after its title, for example "Reactivity (3)" or "Updates (off)", without the parentheses in the accessible name, and no number at zero. Plugin sections SHALL leave the header count slot empty. The Slots section SHALL show "<filled> of <total> filled" (title "<filled> of <total> slots have projected content").

#### Scenario: Slots [unit]
- **WHEN** a component has 2 slots and one has content
- **THEN** the Slots header reads "1 of 2 filled"
