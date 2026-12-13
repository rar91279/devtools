## ADDED Requirements

### Requirement: No unused runtime helper library
The extension's `package.json` SHALL NOT list `tslib`, and `tsconfig.json` SHALL NOT set `importHelpers`; the lockfile SHALL hold no `private-registry.example` URL.

#### Scenario: Package check [unit]
- **WHEN** `package.json`, `tsconfig.json` and `bun.lock` are read
- **THEN** no dependency is named `tslib`, `compilerOptions.importHelpers` is not true and no lockfile line contains `private-registry.example`
