## MODIFIED Requirements

### Requirement: Legend and zoom above the waterfall
Above the waterfall one bar SHALL hold the `toolbar` "Row types" (`layer-chip` buttons with `aria-pressed` and the type word, on by default, no check glyph, only for types the profile has, not rendered below 2 types; plus the non-interactive keys) and the buttons "Zoom in", "Zoom out" and "Fit". Turning a type off SHALL hide those rows and show their children under the nearest shown ancestor.

#### Scenario: Order [unit]
- **WHEN** a profile with component and request rows is shown in the Waterfall view
- **THEN** in DOM order the "Row types" toolbar and "Zoom in" come before the tree "Waterfall"

#### Scenario: Hide requests [unit]
- **WHEN** the user presses "Requests"
- **THEN** it has `aria-pressed="false"` and no request row is shown

#### Scenario: One type [unit]
- **WHEN** the profile has only component rows
- **THEN** no "Row types" toolbar is rendered and "Zoom in" is

### Requirement: Body read segment
A request bar with `read` SHALL end in a lighter "Reading the body" segment as long as the read (call to settle), ending at the read end, the waterfall SHALL show a "Reading the body" key while a row has one (at 420 px tab width and wider), and the request row label and detail SHALL add "read <ms> ms".

#### Scenario: Read segment [unit]
- **WHEN** a request span with `read` is rendered
- **THEN** the bar has a read segment ending at the read end and the detail says "read"

#### Scenario: User detail in Chrome [e2e]
- **WHEN** the Profiler records navigation to `/users/1` on each fixture
- **THEN** the user request row has a read segment ending at or after its download and its detail says "read"

## ADDED Requirements

### Requirement: Legend chip look and keys
A pressed "Row types" chip SHALL show its type colour as its bottom border, the same look as the Timeline layer chips, and no chip SHALL hold a swatch. The keys "Waiting" and "Reading the body" SHALL follow the chips after a divider, without a chip border. Below 420 px tab width the keys SHALL NOT be shown; the bar's waiting and read segments SHALL carry the titles "Waiting" and "Reading the body".

#### Scenario: Chips without swatch [unit]
- **WHEN** a profile with component and request rows is shown
- **THEN** each "Row types" chip has its type class (`wf-component`, `wf-request`) and no `.wf-swatch`

#### Scenario: Keys after a divider [unit]
- **WHEN** a profile has a waiting row and a read request
- **THEN** the "Waiting" and "Reading the body" keys come after the last chip, are not buttons, and the bar's waiting segment has the title "Waiting"

#### Scenario: Chip underline and narrow keys in Chrome [e2e]
- **WHEN** the Profiler shows a recorded navigation on the v2 fixture at 760 px and at 400 px tab width
- **THEN** at 760 px a pressed chip's bottom border colour equals its type colour and the keys are visible after a divider; at 400 px no key is visible
