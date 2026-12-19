## ADDED Requirements

### Requirement: Subscription owner and site
Each subscription recorded while the hook is attached SHALL keep the id and name of the custom element whose lifecycle (Aurelia 2 `activate` or `deactivate`, Aurelia 1 `bind`, `attached`, `detached` or `unbind`) or recorded event handler runs when it subscribes, as strings, and its subscribe site as url, line and column. Channel and type listener rows and Received by rows SHALL carry them as `ownerId`, `ownerName` and `src`. Aurelia 1 and Aurelia 2.

#### Scenario: Subscribe in attached [unit]
- **WHEN** `user-card` subscribes to `user:saved` inside its `attached` hook
- **THEN** a delivered `user:saved` message's Received by row has `ownerName: 'user-card'`, that instance's `ownerId` and a `src` with the subscribe line

#### Scenario: Subscribe outside a lifecycle [unit]
- **WHEN** a subscription is made in a timer callback
- **THEN** its rows have no `ownerId` and no `ownerName`
