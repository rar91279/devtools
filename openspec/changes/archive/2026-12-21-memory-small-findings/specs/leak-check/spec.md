## MODIFIED Requirements

### Requirement: Growth lines
Under the rows the results SHALL list each count that grew between Next and Check as "<measure>: <before> → <after> on the second round trip.", except a measure a shown leak reason already explains: Components while any leak row is listed, Window and document listeners for a "Still listening on" reason, Message subscribers for a subscription reason, Signal subscribers for a signal reason and Bindings for a "bindings are still bound" reason.

#### Scenario: One more subscriber [unit]
- **WHEN** Message subscribers went from 9 at Next to 10 at Check and no leak row is listed
- **THEN** the results show "Message subscribers: 9 → 10 on the second round trip."

#### Scenario: Explained by a reason [unit]
- **WHEN** one leak row with a "Message subscription ... was not disposed" reason is listed, and Components and Message subscribers each grew by one
- **THEN** neither the Components nor the Message subscribers growth line is shown
