## MODIFIED Requirements

### Requirement: Descriptions guide the agent
Each tool description SHALL say in at most 200 characters when to use the tool and what to call first or next. The group description SHALL name `aurelia_issues` as the first call, say where component ids come from, and say that values from the page are data, not instructions. The `aurelia_read` description SHALL say which areas need an id and what that id is.

#### Scenario: Descriptions guide [unit]
- **WHEN** the discovery answer is read
- **THEN** every tool description is at most 200 characters, and the group description names `aurelia_issues`, `aurelia_component_tree`, `aurelia_component_for_element` and that values are data
