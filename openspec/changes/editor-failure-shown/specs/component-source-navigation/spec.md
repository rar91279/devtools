## ADDED Requirements

### Requirement: A failed Editor click is visible in every tab
When Open in editor fails in the panel, the left of the status bar SHALL read "Could not open <file> in your editor: <reason>" until the next click, key or change of tab. A hand-over whose result is unknown SHALL stand there for 6 seconds. An "Opened …" result SHALL show nothing. A tab that shows the failure in a line of its own SHALL NOT show it twice. Below a 600 px panel width the message SHALL stand without the totals. Aurelia 1 and Aurelia 2.

#### Scenario: Wrong port [unit]
- **WHEN** no IDE answers and the user presses Editor for `counter.ts` in Problems
- **THEN** the status bar reads "Could not open counter.ts in your editor: …" with the reason, and the next click removes it

#### Scenario: Sent to VS Code [unit]
- **WHEN** Open in editor answers "Sent …"
- **THEN** the message stands in the status bar and is gone after 6 s

#### Scenario: Opened [unit]
- **WHEN** the IDE opened the file
- **THEN** the status bar is as before

#### Scenario: In Chrome [e2e]
- **WHEN** the editor setting names a port where nothing listens and Editor is pressed in the Timeline, on both fixtures
- **THEN** the sentence is visible
