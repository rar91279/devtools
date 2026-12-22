## ADDED Requirements

### Requirement: Relationship and rights note
The README, the user guide and the Antora start page SHALL say near their top that the project is not made by the Aurelia team, has no relationship with the Aurelia team or its products and is not endorsed or supported by them, and that the Aurelia name, logo, designs and other Aurelia marks belong to the Aurelia team or whoever else holds the rights to them. The Antora site footer SHALL carry the rights note on the left and "Built with Antora" on the right.

#### Scenario: Note in the docs [unit]
- **WHEN** `README.md`, `docs/user-guide.md` and `docs/antora/modules/ROOT/pages/index.adoc` are read
- **THEN** each names no relationship with the Aurelia team and says the Aurelia marks belong to their rights holders
