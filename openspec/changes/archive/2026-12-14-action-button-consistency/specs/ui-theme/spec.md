## ADDED Requirements

### Requirement: One navigation action button
Every Reveal in Elements, Open in Sources and Open in editor button outside menus SHALL be the shared `nav-action` element in the Components inspector header style: borderless, the `<>`, `{}` or pencil icon, the label "Elements", "Sources" or "Editor" (icon only on dense inspector member rows and in narrow containers), a tooltip and an aria-label naming the action. An unavailable action SHALL stay focusable with `aria-disabled="true"`.

#### Scenario: Same look in Messaging and Components [unit]
- **WHEN** Messaging shows a message's detail and the Components inspector shows `user-card`
- **THEN** both Open in Sources buttons have the class `nav-action`, no class `text-btn`, the same icon path and the visible label "Sources"

#### Scenario: Every place [unit]
- **WHEN** every `src/**/*.html` template is read
- **THEN** no `<button>` other than the one in `nav-action.html` and menu items offers Reveal in Elements, Open in Sources or Open in editor

#### Scenario: Names for assistive technology [unit]
- **WHEN** `nav-action` renders with kind `editor` and subject `AuthService`
- **THEN** its aria-label is "Open AuthService in editor", its visible label "Editor" is hidden from assistive technology, and with `disabled` it has `aria-disabled="true"` and no `disabled` attribute

#### Scenario: Panel tabs in real DevTools [e2e]
- **WHEN** Messaging, Timeline, Router, Services and Profiler show a detail with these actions
- **THEN** each action is a `.nav-action` button with its short label and opens what it opened before
