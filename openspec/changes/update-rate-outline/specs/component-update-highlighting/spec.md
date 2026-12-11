## MODIFIED Requirements

### Requirement: Flash appearance
Each box SHALL be a solid `#b6307f` outline on the host rect (or the `Range` rect for containerless components) that grows stronger with the component's updates since the box appeared (see "Strength by count"), with a name and `×N` label when the box is at least 40×20 px. It SHALL fade over its last 300 ms unless `prefers-reduced-motion: reduce`, and SHALL use `Highlight`, `Canvas` and `CanvasText` with no fill under `forced-colors: active`.

#### Scenario: Label on large boxes only [unit]
- **WHEN** one updated component is 200×50 px and another is 30×10 px
- **THEN** only the first box has a label with its name and `×1`

#### Scenario: Strength by count [unit]
- **WHEN** one component updates once and another 12 times in a frame, and after its box has gone the second updates 5 more times
- **THEN** the boxes have the classes `box` (2px, no fill) and `box hotter` (4px with a translucent fill of the same colour, label `×12`), and the second's new box `box hot` (3px, no fill) with the label `×17`, the total

#### Scenario: Hot flash [e2e]
- **WHEN** on the v2 fixture Track updates is on and the user clicks the counter 12 times quickly (one click per task)
- **THEN** a flash box in the page's overlay has the `hotter` class

#### Scenario: Aurelia 1 hot flash [e2e]
- **WHEN** the same is done on the v1 fixture
- **THEN** a flash box in the page's overlay has the `hotter` class

#### Scenario: Reduced motion and forced colours [manual]
- **WHEN** the OS has reduced motion on, or forced colours are active
- **THEN** the box shows without fading, or in the system Highlight colour without a fill
