## MODIFIED Requirements

### Requirement: Recording toolbar order
Recording toolbars SHALL use the order Record, Reload and…, Clear, then Save, Load, Compare, with the filter in the search row above the list (Memory has "Check for leaks" before them), and the shortcuts Ctrl+E (Record), Ctrl+Shift+E (Reload and…) and Ctrl+L (Clear), each in `aria-keyshortcuts`, the title and the Keyboard shortcuts list.

#### Scenario: Profiler and Memory keys [unit]
- **WHEN** the Profiler and the Memory tab are rendered
- **THEN** Profiler Record, Reload and profile and Clear have `Control+E`, `Control+Shift+E` and `Control+L`, and Memory Record creations and Clear have `Control+E` and `Control+L`

### Requirement: Empty sections close with none
A collapsible detail section with nothing to show SHALL render only its closed header with "none" (or "off" for a switched-off recorder) in the count slot and no body, as the inspector's Dependency injection section does; a reason, when one is needed, SHALL be in the header's title. A section with items SHALL show their count in the slot. The inspector's Updates section keeps its body, which offers Turn on or says how updates arrive. This applies on Aurelia 1 and 2.

#### Scenario: Service nobody injects [unit]
- **WHEN** a registration no component injects is selected in Services
- **THEN** the Used by header shows "none", has no body and its title says "No component injects it. Services that inject it are not listed."

#### Scenario: Idle page [unit]
- **WHEN** the Overview has no error and nothing records
- **THEN** no "This page" section and no "No router, no store" text is rendered

#### Scenario: Payload with only its type [unit]
- **WHEN** a Store action whose payload is `{ type: 'increment' }` and whose row label is "increment" is selected
- **THEN** no Action payload section is shown
