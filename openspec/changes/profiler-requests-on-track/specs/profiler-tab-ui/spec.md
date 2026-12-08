## ADDED Requirements

### Requirement: Body read segment
A request bar with `read` SHALL draw a lighter "reading the body" segment from the download end to the read end, and the request detail SHALL add "read <ms> ms".

#### Scenario: Read segment [unit]
- **WHEN** a request span with `read` is rendered
- **THEN** the bar has a read segment ending at the read end and the detail says "read"

#### Scenario: User detail in Chrome [e2e]
- **WHEN** the Profiler records navigation to `/users/1` on each fixture
- **THEN** the user request row has a read segment ending at or after its download and its detail says "read"
