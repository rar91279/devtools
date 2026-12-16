## MODIFIED Requirements

### Requirement: Container nesting and counts
Each container entry SHALL carry `componentId` (null for roots), `parentId` (the nearest listed ancestor by component ancestry, or the app root) and `ownNames` with the names of its own app and framework registrations, as `listRegistrations` names them; resource registrations are left out.

#### Scenario: Nested component containers
- **WHEN** listed component B is a descendant of listed component A, with an unlisted component between them
- **THEN** B's `parentId` is A's id and A's `parentId` is `root:0`

#### Scenario: Own counts
- **WHEN** a container holds two app, one resource and five framework registrations
- **THEN** its `ownNames` has the keys `app` and `framework` only, `app` holds the two app names and `framework` five names
