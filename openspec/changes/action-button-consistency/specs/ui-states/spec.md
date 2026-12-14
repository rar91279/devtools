## MODIFIED Requirements

### Requirement: One look for source links
Every detail area that opens code SHALL use two `nav-action` buttons in this order: "Sources" (`aria-label` "Open <thing> in Sources") and "Editor" (`aria-label` "Open <thing> in editor"), in the Components inspector header style: the Services detail, the Router route detail and fallback row, the Profiler detail, the Messaging detail, the Timeline detail and the inspector Errors section. The inspector header uses the same buttons; stack frames and dense member rows use their icon-only form.

#### Scenario: Services detail [unit]
- **WHEN** a registration with a class key is selected in Services
- **THEN** the detail shows the `nav-action` buttons "Sources" and "Editor" in that order, named "Open AuthService in Sources" and "Open AuthService in editor", and no `text-btn` source button

#### Scenario: Router fallback [unit]
- **WHEN** a route with a fallback function is shown
- **THEN** its fallback row has a `nav-action` button "Sources" named "Open fallback in Sources"
