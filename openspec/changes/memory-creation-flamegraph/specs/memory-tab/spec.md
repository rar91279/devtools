## ADDED Requirements

### Requirement: Record creations
The Memory toolbar SHALL have a toggle "Record creations" (`aria-pressed`) that starts and stops creation sampling, disabled while Check for leaks is open. While recording the section "Where objects are created" SHALL say "Recording…" with live totals; a page reload SHALL stop it and say "Recording stopped: page reloaded".

#### Scenario: Record and stop [e2e]
- **WHEN** on the v2 and the v1 fixture the user presses "Record creations", adds a user card (or the v1 equivalent) and presses it again
- **THEN** the section shows totals above zero for components, views and bindings and a flame graph

### Requirement: Creation flame graph
After a recording the tab SHALL show the merged stacks as a top-down flame graph (width = sampled creations, outermost frame on top), with a kind filter (All, Components, Views, Bindings, Subscriptions; a kind not found greyed with the title "Not found in this app") and "Hide framework frames" (on by default). Each frame SHALL have a title with name, count and share; a selected frame SHALL show "Sources" and "Editor" `nav-action` buttons for its site.

#### Scenario: Merge [unit]
- **WHEN** two binding stacks share their two outer frames and differ in the third
- **THEN** the graph has one node per shared frame with the summed count and two children

#### Scenario: Filter [unit]
- **WHEN** the user picks "Views"
- **THEN** only view stacks are counted and the root width equals the sampled view creations

#### Scenario: Frame opens in Sources [e2e]
- **WHEN** on the v2 fixture the user selects the widest app frame and activates "Sources"
- **THEN** Sources opens the fixture file at that line

### Requirement: Creation scope note
The section SHALL say "Where Aurelia creates components, views, bindings and subscriptions, sampled 1 in 10 while recording. Not the whole JavaScript heap: for that use Chrome's Memory panel, Allocation sampling." and, when capped, "Sampling stopped at the limit; totals are still exact."

#### Scenario: Note [unit]
- **WHEN** the section renders
- **THEN** it contains the scope note text
