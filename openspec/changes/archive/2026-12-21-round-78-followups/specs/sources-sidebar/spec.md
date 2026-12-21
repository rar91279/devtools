## MODIFIED Requirements

### Requirement: Read-only Sources pane
The Sources pane SHALL NOT offer editing or forcing. Its toolbar SHALL hold only Refresh and the "Paused in" or "Last selected" note, without a "Read only" word or the Aurelia version; the note's title SHALL end with a read-only sentence that says where to edit values (the Aurelia panel or the Elements pane, named in the title), so no note line takes height from the sections.

#### Scenario: No edit [unit]
- **WHEN** a component is shown in the Sources pane
- **THEN** its values have no edit control, the toolbar shows the note and no "Read only" text or version label
