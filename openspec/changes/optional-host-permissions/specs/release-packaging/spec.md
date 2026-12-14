## MODIFIED Requirements

### Requirement: Permissions are justified
Every entry of `manifest.json` `permissions`, `host_permissions` and `optional_host_permissions` SHALL have one justification line and one code reference in `docs/store/listing.md`, which also says whether Chrome grants it at install (`at install`) or keeps it optional (`optional, not requested`). A permission no code uses SHALL be removed; the optional host entries are kept as the user decided on 2026-12-14 and are justified by the reads they would cover.

#### Scenario: Audit table [unit]
- **WHEN** the listing's permission table is compared with `manifest.json`
- **THEN** each manifest entry of the three keys has exactly one row with a code reference and the right "Granted" value, and no row names a permission the manifest lacks

## ADDED Requirements

### Requirement: Required and optional host permissions
`manifest.json` SHALL declare `http://localhost/*` and `http://127.0.0.1/*` as `host_permissions` and `file:///*`, `http://*/*` and `https://*/*` as `optional_host_permissions`, and no other host or API permission.

#### Scenario: Manifest [unit]
- **WHEN** `manifest.json` is read
- **THEN** `host_permissions` is exactly `http://localhost/*`, `http://127.0.0.1/*`, `optional_host_permissions` is exactly `file:///*`, `http://*/*`, `https://*/*`, and `permissions` is empty
