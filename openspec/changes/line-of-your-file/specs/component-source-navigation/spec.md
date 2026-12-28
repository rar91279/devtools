## ADDED Requirements

### Requirement: A shown line is a line of your file
A place in code shown as "<file>:<line>" (Published from, Dispatched from, Problems and its stack, Errors, creation frames) SHALL use the lookup that its click uses. Until the answer is there, and when a source map exists but cannot be read or does not hold the place, only the file name SHALL show. A file without a source map SHALL show its own line. Only rows on the screen SHALL ask, and one file SHALL be asked for once.

#### Scenario: Mapped line [unit]
- **WHEN** a site is line 73 of the generated `counter.ts` and line 23 of the original
- **THEN** the text is `counter.ts` first and then `counter.ts:23`, and never `counter.ts:73`

#### Scenario: Map not readable [unit]
- **WHEN** the source map of the file cannot be loaded
- **THEN** the text stays `counter.ts`

#### Scenario: No source map [unit]
- **WHEN** the file has no source map
- **THEN** the text is the file with its own line

#### Scenario: Line in Chrome [e2e]
- **WHEN** a message is published from `counter.ts` on both fixtures
- **THEN** the shown line is the line of the publish call in the source file

### Requirement: Framework frames fold by the original file
Once the original file of a stack frame is known, whether it is a framework frame SHALL be decided by that file.

#### Scenario: Frame of the framework in a bundle [unit]
- **WHEN** a frame of `app.js` maps to a file below `node_modules/aurelia-framework`
- **THEN** it folds with the other framework frames

### Requirement: Subscribers show the line of your file
In Messaging, a subscriber that is named by the place where it subscribed, the "Subscribed at" column and the title of its Sources button SHALL follow the requirement "A shown line is a line of your file".

#### Scenario: Arrow function [unit]
- **WHEN** an arrow function subscribed on line 41 of the generated `app.ts`, which is line 12 of the original
- **THEN** its name is `app.ts` first and then `app.ts:12`
