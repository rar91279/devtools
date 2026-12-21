## ADDED Requirements

### Requirement: Restore old value
The Event detail of a watched-change row SHALL offer "Restore old value" in its more menu when the row is from the live page, names a component still on the page and a plain top-level property, and its old value is a number, boolean, `null` or a recorded string. It SHALL count only when it previews to the recorded `from` text. It SHALL write that value through the property write the inspector uses and announce "Restored <prop>". Otherwise the item SHALL NOT be shown. Aurelia 1 and 2.

#### Scenario: Restore a number [unit]
- **WHEN** a watched change of `app.count` from 7 to 8 is selected and the user picks "Restore old value"
- **THEN** `setPropertyById(<app id>, 'count', 7)` is called and "Restored count" is announced

#### Scenario: Not for objects [unit]
- **WHEN** a watched change whose old value is an object, or a Date shown unquoted, is selected
- **THEN** the more menu has no "Restore old value"

#### Scenario: Not for loaded files [unit]
- **WHEN** a watched change from a loaded Timeline file is selected
- **THEN** the more menu has no "Restore old value"

#### Scenario: Restore in Chrome [e2e]
- **WHEN** on both fixtures the user logs changes of the root's count, records, clicks increment, selects the change row and picks "Restore old value"
- **THEN** the page shows the old count and a new change row appears

### Requirement: Failed restore says why
When the restore write fails (for example a getter without a setter, which the panel cannot tell apart), the Event section SHALL show "Could not restore <prop>: <reason>" and announce it.

#### Scenario: Failed write [unit]
- **WHEN** the write returns `{ error }`
- **THEN** the Event section shows "Could not restore <prop>: <error>"
