## ADDED Requirements

### Requirement: Long animation frames per activity
While the Profiler records, the hook SHALL keep the long animation frames Chrome reports (at most 200, the longest) and SHALL attach to each activity the frames that overlap it, up to five, longest first, each with its duration, blocking duration and longest script when Chrome names one. Nothing SHALL be observed outside a recording.

#### Scenario: Overlapping frames attach longest first [unit]
- **WHEN** frames of 80 ms and 150 ms overlap an activity
- **THEN** the activity's `frames` lists the 150 ms frame first

#### Scenario: Frame outside every activity [unit]
- **WHEN** a frame ends before the first activity starts
- **THEN** no activity lists it

#### Scenario: Cap [unit]
- **WHEN** 250 frames were observed
- **THEN** the 200 longest are kept

#### Scenario: Saved profile with frames [unit]
- **WHEN** a saved profile has `frames` with a non-numeric `duration`
- **THEN** the file is rejected as not a profile, and one without `frames` loads
