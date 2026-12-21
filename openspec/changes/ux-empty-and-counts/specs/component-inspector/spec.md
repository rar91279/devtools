## ADDED Requirements

### Requirement: Updates count
The Updates section's count slot SHALL read "off" while the update-tracking setting is off, and once the section is expanded with the setting on, the number of listed updates or "none". Aurelia 1 and Aurelia 2.

#### Scenario: Setting off [unit]
- **WHEN** the setting is off
- **THEN** the Updates header count reads "off"

#### Scenario: Count of listed updates [unit]
- **WHEN** the setting is on and the expanded section lists two updates
- **THEN** the header count reads "2"; with no update it reads "none"
