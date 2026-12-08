## ADDED Requirements

### Requirement: Permissions are justified
Every entry of `manifest.json` `permissions` and `host_permissions` SHALL have one justification line and one code reference in `docs/store/listing.md`. A permission no code uses SHALL be removed.

#### Scenario: Audit table [unit]
- **WHEN** the listing's permission table is compared with `manifest.json`
- **THEN** each manifest entry has exactly one row with a code reference, and no row names a permission the manifest lacks

### Requirement: Privacy policy matches the build
`PRIVACY_POLICY.md` SHALL name only permissions the manifest declares, SHALL say that settings are kept in the extension's local storage, that files are written only when the user saves them, and that Open in editor and the JetBrains IDE search in Settings contact only the user's own IDE on localhost.

#### Scenario: No phantom permission [unit]
- **WHEN** the permission names in `PRIVACY_POLICY.md` are compared with `manifest.json`
- **THEN** every named permission is declared in the manifest

### Requirement: Store images
With `STORE=1`, the docs screenshot spec SHALL write only five 1280x800 screenshots and one 440x280 small promo tile to `docs/store/`. Without it, the spec SHALL write only the guide screenshots.

#### Scenario: Store pass [e2e]
- **WHEN** `STORE=1` runs `e2e/docs/screenshots.spec.ts`
- **THEN** `docs/store/` holds six PNG files with those sizes
