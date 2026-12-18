## ADDED Requirements

### Requirement: Owners of a cached component's containers
On Aurelia 2 the hook SHALL take container owners only from the inspected controller's parent chain and SHALL give the root container an owner only when the top of that chain is the app root. No container SHALL be named after an element it registers locally. Aurelia leaves a cached (deactivated) controller without a parent, so the containers above it show no owner.

#### Scenario: Cached child of an if [unit]
- **WHEN** the DI data is read for a cached component whose controller has no parent, below a container that registers `team-chip` locally
- **THEN** the hierarchy names the component's own container after it, names no owner for the two containers above it, and the root reads "Root" with no owner id
