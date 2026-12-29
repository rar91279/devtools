## ADDED Requirements

### Requirement: A frame without a document is not gone yet
When an eval in a frame fails with `E_NOTFOUND`, the panel SHALL ask the top page whether an iframe with that address is still there. When it is not, or this cannot be told, the frame SHALL count as gone at once. When it is, the panel SHALL keep its row and the selection and ask the frame again every 500 ms, at most 20 times, and then count it as gone. Nothing SHALL be said while it waits.

#### Scenario: Moment without a document [unit]
- **WHEN** an eval in the selected frame fails with `E_NOTFOUND` once, the top page still holds its iframe, and the next try answers
- **THEN** the frame stays selected and no announcement is made

#### Scenario: Iframe removed [unit]
- **WHEN** the eval fails and the top page holds no iframe with that address
- **THEN** the frame counts as gone at once

#### Scenario: Never answers [unit]
- **WHEN** 20 more tries fail
- **THEN** the panel goes back to the top page and says "The frame of the selected component is gone."

#### Scenario: Unknown iframe [unit]
- **WHEN** the frame stands inside another iframe, so the top page cannot tell
- **THEN** it counts as gone at once, as before

## MODIFIED Requirements

### Requirement: Selected frame disappears
When a frame the panel reads is gone, or a discovery run no longer lists that frame with an app, its frame row SHALL go and the panel SHALL stop reading it. If the selected component was inside it, the panel SHALL select the top frame's first component, move the other tabs back to the top frame and announce "The frame of the selected component is gone.". A navigation of the top page SHALL clear every frame row.

#### Scenario: Frame removed
- **WHEN** a component in the cross-origin iframe of `frames.html` is selected and that iframe is removed
- **THEN** the announcement is made, its frame row is gone and the "App in" label names the same-origin iframe, the remaining app

### Requirement: Gone frames are not listed
A frame that counts as gone SHALL be left out of the frame list while its probe fails, even when its document is still among the resources, and listed again once a probe finds it.

#### Scenario: Gone frame not listed [unit]
- **WHEN** `http://localhost:4174/` counts as gone and its document is still among the resources
- **THEN** the frames are listed without it, and with it again once its probe succeeds
