## ADDED Requirements

### Requirement: Called by while paused in a converter
When the page is paused inside a value converter call made while the Timeline records, the Sources pane SHALL show the calling component and its toolbar note SHALL read "Called by <component>". Outside such a call the note SHALL follow "Paused in or last selected". Aurelia 1 and Aurelia 2.

#### Scenario: Called by [unit]
- **WHEN** a paused read answers with a converter call of `dateFormat` from `user-card`
- **THEN** the pane shows `user-card` and the note reads "Called by user-card"

#### Scenario: Paused in a converter in Chrome [e2e]
- **WHEN** the Timeline records and the page pauses in the fixture converter's `toView`, on each fixture
- **THEN** the Sources pane note reads "Called by <component>" with the caller's name

### Requirement: Called by title
The "Called by" note's title SHALL read "The page is paused in the value converter <name>, called by <expression> on <target> of <component>. Read only: edit values in the Aurelia panel or the Elements pane."; on Aurelia 1 it SHALL leave out "on <target>".

#### Scenario: Title [unit]
- **WHEN** the note reads "Called by user-card" for `born | dateFormat` on `text`
- **THEN** its title is "The page is paused in the value converter dateFormat, called by born | dateFormat on text of user-card. Read only: edit values in the Aurelia panel or the Elements pane."
