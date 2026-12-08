## ADDED Requirements

### Requirement: Body read segment
A request bar with `read` SHALL end in a lighter "Reading the body" segment as long as the read (call to settle), ending at the read end, the waterfall SHALL show a "Reading the body" key while a row has one, and the request row label and detail SHALL add "read <ms> ms".

#### Scenario: Read segment [unit]
- **WHEN** a request span with `read` is rendered
- **THEN** the bar has a read segment ending at the read end and the detail says "read"

#### Scenario: User detail in Chrome [e2e]
- **WHEN** the Profiler records navigation to `/users/1` on each fixture
- **THEN** the user request row has a read segment ending at or after its download and its detail says "read"
