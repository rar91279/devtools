## ADDED Requirements

### Requirement: Dotted underline guide wording
The user guide SHALL explain dotted names under "Names with a dotted underline": Not observed and Not read mean the view does not follow; Dirty-checked means the view follows by polling, which costs time. It SHALL give the Aurelia 1 advice without `@watch`, and say that getters, functions, DOM nodes, class instances and injected services are not marked.

#### Scenario: Guide text [unit]
- **WHEN** `docs/user-guide.md` is read
- **THEN** it has the heading "Names with a dotted underline", says "follows by polling" for Dirty-checked, and names `BindingEngine.propertyObserver` for Aurelia 1
