## ADDED Requirements

### Requirement: Descriptions guide the agent
Each tool description SHALL say in at most 200 characters when to use the tool and what to call first or next. The group description SHALL name `aurelia_issues` as the first call and say where component ids come from. The `aurelia_read` description SHALL name the areas that need an id and what that id is.

#### Scenario: Descriptions guide [unit]
- **WHEN** the discovery answer is read
- **THEN** every tool description is at most 200 characters, the group description names `aurelia_issues`, `aurelia_component_tree` and `aurelia_component_for_element`, and the `aurelia_read` description names `route`, `activations`, `dependencies` and `definition`
