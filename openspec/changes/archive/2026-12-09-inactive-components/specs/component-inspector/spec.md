## ADDED Requirements

### Requirement: Inspector for a cached component
Selecting a cached row SHALL show the component in the inspector read-only, with a note naming the template controller that hides it ("Hidden by if: shows again when its condition is true.", or "...is false." for a component in the else branch), and without Reveal in Elements, highlight or any edit control. Open in Sources and Open in editor stay available, as the class is still there.

#### Scenario: Read-only cached component [unit]
- **WHEN** the inspector shows a component whose node has `inactive: true`
- **THEN** the note is shown, Reveal in Elements is absent, no property row offers an edit control and Open in Sources is enabled
