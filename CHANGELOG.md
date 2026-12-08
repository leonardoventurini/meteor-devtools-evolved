# Change Log

All notable changes to this project will be documented in this file.

> The dates refer to when it was made available in the Chrome platform.

## [Unreleased]

## [2.0.0-beta.4]

### Changed

- Simplified DDP Playground into a single workspace focused on composing methods
  and publication probes, running against the selected application connection,
  browsing observed endpoints, and inspecting response and baseline evidence.

### Removed

- Removed the Playground testing harness, including declarative expectations,
  parameter matrices and sequential scheduling, IndexedDB case and snapshot
  persistence, structured comparisons, transfer redaction and import/export, and
  the separate Run and History tabs.
- Removed isolated and Accounts-reused Playground connections along with
  owned-connection tracking.
- Removed the unused Popup entrypoint, Help toolbar menu and drawer,
  PartnersGrid component, bundled author portrait asset, and `@heroicons/react`
  dependency.

## [2.0.0-beta.3]

### Changed

- Replaced the Help drawer's author portrait with the JPEG asset.
- Pinned GitHub Actions workflow references to full commit SHAs.

### Fixed

- Remediated root extension, Meteor 3.5, and Meteor 2.16 fixture dependency
  advisories while preserving Rspack compatibility pins and the Meteor 2
  baseline.

## [2.0.0-beta.2]

### Changed

- Changed Meteor integration CI startup to launch the supervised fixture directly
  so browser tests waited for fixture cleanup.
- Changed GitHub CI push verification to follow the main branch.

### Fixed

- Fixed startup errors when Meteor became available before its DDP or Mongo
  globals by waiting for the complete client runtime before initialization.

### Removed

- Removed GitHub API host access and the live star count while retaining the
  Star and Issues links in the DevTools toolbar.

## [2.0.0-beta.1]

### Changed

- Reorganized Playground into focused Run and History workspaces, with observed
  endpoints and advanced testing progressively disclosed, guided expectation,
  matrix, and transfer-redaction builders with optional raw JSON, and a linked
  task guide while preserving drafts, active work, saved records, and comparison
  workflows.
- Replaced runtime styled-components styling with component-scoped CSS Modules
  and shared design tokens, and separated Playground presentation into focused
  components while retaining existing workflows.

### Added

- Added searchable Playground endpoint suggestions that load the selected name
  and latest retained arguments from observed traffic, scoped to the connection
  and operation, with mouse and keyboard selection.
- Added a headless packaged-panel layout check that runs without a Meteor server.

### Removed

- Removed styled-components, its unused polished helper, and obsolete runtime
  styling mixins and breakpoint definitions from the extension.

## [2.0.0]

### Added

- Added a DDP Playground with editable connection-specific method calls,
  shared and isolated publication probes, observed endpoint discovery,
  bounded parameter matrices, and structured evidence comparisons.
- Added anonymous isolated Playground execution and explicit session reuse
  when the selected connection supports standard Meteor Accounts credentials.
- Added declarative Playground expectations for outcomes, error codes, field
  values and presence, numeric bounds, and document counts, with inconclusive
  results when captured evidence cannot support a definite claim.
- Added reviewed Playground cases, immutable labeled snapshots, and versioned
  JSON transfers in separate local storage with credential redaction.
- Added a modern, optically centered Meteor brand mark across browser extension
  chrome and the panel toolbar.
- Added accessible expand-all and collapse-all JSON controls with a persisted
  default tree depth.
- Added a dedicated, copyable document ID field to every Minimongo result row.
- Added case-insensitive JSON key/value filtering with ancestor preservation,
  original array indexes, automatic match expansion, and highlighting.
- Added collision-safe, session-stable discovery of unnamed local Minimongo
  collections while retaining their actual null names as metadata.
- Added stable identities and transparent DDP stream capture for the default
  connection and every additional connection created through `DDP.connect`.
- Added a global connection selector that isolates DDP logs, subscriptions, and
  Minimongo snapshots by server instead of silently merging their data.
- Added a safe right-side query drawer for captured Minimongo snapshots with
  Compass-style object syntax, blank-field defaults, allowlisted selectors,
  dotted fields, field-scoped substring and native regular-expression matching,
  sort, positive integer limits, and projection.
- Added reload-safe Minimongo query and draft persistence isolated by inspected
  tab and DDP connection.
- Added a persisted DDP startup-history option that can preserve cached traffic
  or atomically begin inspection from newly captured messages.
- Added root Vitest coverage for pagination, circular JSON serialization, and
  string utilities.
- Added Node 26 CI verification for immutable installs, linting, typechecking,
  tests, Chrome and Firefox production builds, dependency audits, and a
  parallel Meteor 2/3 browser-integration matrix with failure diagnostics.
- Added pinned, strictly typed Playwright Chromium integration coverage for the
  packaged extension's injection, DDP, connection, subscription, Minimongo, and
  panel-rendering boundaries against the Meteor 3.5.1 and 2.16 fixtures.
- Added equivalent Meteor 2.16 and 3.5.1 validation catalogs with 750-record
  deterministic datasets, isolated secondary connections, rich publications
  and methods, controlled lifecycle scenarios, manual controls, and expanded
  packaged-extension coverage. Extended both fixtures with real Accounts sessions,
  access-control scenarios, EJSON round trips, and retry/ownership compatibility
  checks for DDP Playground, including headless reviewed-transfer and
  server-execution workflows on both fixtures.

### Changed

- Replaced immediate DDP replay with a passive Playground draft that requires
  an explicit Run action and a live target before execution.
- Replaced the bulky inline Settings reload warning with an immediate,
  dismissible reload dialog after successful preference changes.
- Moved the DDP startup-history setting into a bottom-anchored DevTools sidebar
  page with an explicit reload action for applying changes to the active
  inspection session.
- Replaced the native connection control with a flat toolbar-style selector
  featuring keyboard navigation, prefix typeahead, resilient connection
  fallback, and accessible Blueprint popover and menu primitives.
- Compacted sidebar navigation to 32px rows and removed its outer vertical gap.
- Moved primary panel navigation into a fixed 160px left sidebar below a
  reliable 40px top toolbar while preserving connection and utility actions at
  the top right.
- Removed the fixed 500-document Minimongo query limit while retaining
  positive-integer validation.
- Bounded retained DDP history to 5,000 events and removed per-batch and
  per-document console diagnostics from capture hot paths.
- Limited stack collection to actionable outbound DDP messages and changed
  Minimongo snapshots from per-message work to explicit panel refreshes.
- Restored Performance capture for non-enumerable Meteor collection methods,
  added Meteor 3 async operations and settlement timing, and corrected average
  runtime calculations.
- Modernized Chrome and Firefox manifests, set Firefox 140 desktop and Firefox
  142 Android as the supported baselines, aligned HTTP(S) injection scope, and
  synchronized packaged versions with `package.json`.
- Upgraded the development runtime to Node.js 26 and Yarn 4.
- Upgraded the extension to React 19, MobX 7, Blueprint 6, Tailwind CSS 4,
  DaisyUI 5, and the current WXT and Vite 8 toolchain.
- Upgraded runtime libraries to Dexie 4, Luxon 3, styled-components 6, and
  pretty-bytes 7.
- Replaced the custom Webpack build, manifest copying, and browser launch
  orchestration with typed WXT entrypoints, generated manifests, artifact
  validation, and store packaging.
- Modernized stack traces with cleaned and raw views, application-frame
  highlighting, duplicate grouping, source locations, and DevTools navigation.
- Migrated legacy Blueprint popovers to the React 19-compatible positioning
  implementation.
- Upgraded the active fixture to Meteor 3.5.1 with React 19 and a pinned,
  Meteor-compatible Rspack 1 development stack; upgraded the retained legacy
  fixture to Meteor 2.16.
- Modernized the README and contributor workflow for the current toolchain.
- Replaced shell-sourced `.envrc` helpers with documented Just recipes for
  development, Meteor maintenance, and release packaging.

### Removed

- Removed the standalone browser Options page after moving its setting into the
  DevTools panel.
- Removed the obsolete author website action and Galaxy partner card from the
  Help drawer.
- Removed retired Google Analytics telemetry, its UUID dependency, and its
  external host permission while preserving all navigation actions.
- Retired the Sponsor toolbar action and its GitHub Sponsors link, and removed
  the decorative emoji from the Chrome DevTools tab title.
- Removed the redundant Meteor 2.0, 2.2, and 2.2.4 compatibility fixtures in
  favor of a single maintained Meteor 2.16 baseline.

### Fixed

- Preserved responsive padding around Settings content inside the shared panel
  layout.
- Kept the bottom-anchored Settings navigation item inside the visible sidebar.
- Ensured development and E2E commands cleaned up their owned Meteor process
  trees on failure or interruption and reported occupied ports without
  terminating unrelated processes.
- Prevented top-toolbar utility labels from being ellipsized when their full
  actions fit the available width.
- Prevented stale content scripts from reporting uncaught extension-context
  errors after an extension reload or update.
- Made overflowing Minimongo query drawer content vertically scrollable while
  keeping its action footer visible.
- Added standard content padding to the Minimongo query drawer.
- Improved connection selector spacing so its background no longer touches the
  navigation bar edges.
- Extended bounded page-world discovery so slower classic Meteor bundles can
  initialize after the former one-second cutoff.
- Made subscription columns responsive by bounding compact metadata and giving
  Params the remaining table width.
- Fixed Node 26 CI startup by preventing setup-node from invoking Yarn before
  Corepack enables the repository's pinned Yarn 4 release.
- Fixed browser-integration CI startup by adding the npm-installed Meteor CLI
  directory to subsequent GitHub Actions steps.
- Fixed clean-environment Meteor 3 integration startup by pinning Rspack's
  complete SWC dependency set, preventing Meteor's auto-installer from
  disrupting Rspack, and synchronizing Meteor's npm requirements before CI
  installs the fixture.
- Fixed Minimongo capture replacing complete documents with `null` when they
  contain dates, arrays, or valid falsy field values.
- Recovered additional DDP connections created before extension injection when
  they are referenced by Meteor's registered Mongo collections.

### Security

- Added the extension-local `storage` permission solely to persist the DDP
  startup-history preference across the Settings page and background worker.
- Reduced Firefox privileges by removing the unnecessary `tabs` permission and
  declared that the extension collects no data.
- Updated vulnerable transitive dependencies where patched releases are
  available and added enforced production and active-fixture audits to CI.
- Patched active-root AJV and Babel runtime advisories while preserving
  explicitly documented historical Meteor 2 fixture locks, whose advisories
  are reported without blocking the compatibility matrix.
- Removed the deprecated `@types/react-json-tree` stub from the active root
  dependency graph.

## [1.8] - 2023-01-17

## Fixed

- Fixed a bug where the extension crashes on custom Minimongo types specifically on MongoDecimal type.
- Issue where the lodash package would break the extension randomly on some pages and reduced bundle size.

## Added

- Help drawer containing contact information for the author and for partners. Moved the content from the About drawer to the Help drawer.
- Added sponsor button so users can support the project.

## [1.7] - 2022-07-05

## Added

- The Firefox browser is now supported. Thanks to Niloy.

## Changed (development only)

- Now we can build extensions for both Chrome and Firefox using the same codebase.
- New commands added to support the workflow.

## [1.6] - 2022-06-08

## Added

- Now logs are intercepted and stored in the background and loaded when you open the devtools panel.
- Add Meteor emoji to devtool tab.
- Add emojis to some actions in the top bar.
- Add Galaxy Sponsor content.

## Removed

- Removed CRC32 hashes, they did not have much use besides looking cool. Improves performance a bit.

## [1.5] - 2022-04-14

## Added

- Google Analytics for improving the extension.
- The browser action of the extension opens Galaxy.
- Add subscription duration, so we know how long specific subscriptions take.
- Performance tab which measures Minimongo calls.

## Changed

- Upgrade dependencies to latest.
- Add copy JSON button to minimongo drawer.
- Improved minimongo tracking performance and responsiveness.
- By default JSON documents are expanded up to 5 levels now.
- Remove Iosevka font, the default monospaced font from OS.
- Now the extension is loaded slightly earlier, so we don't miss initial Meteor activity.

## Fixed

- Fix stack trace error issue caused by a third party library affecting some users.

## [1.4] - 2020-07-21

## Changed

- Make stack trace and bookmark buttons more accessible.
- Make right menu more responsive.
- Estimated collection size is always visible for all collections.

## Fixed

- Fix `error-stack-parser` global pollution interacting badly with some websites.

## [1.3] - 2020-06-17

## Added

- Meteor `gitCommitHash` is now shown in the status bar.
- Community Slack button (with VFX!!)
- Added subscription search.
- Estimate Minimongo collection byte size.

## Changed

- Subscriptions are clickable and open the params object viewer.
- Improved naming for the extension global variables to avoid collisions.
- Removed horizontal scroll constraint, but making it more responsive is too much work for now.

## Fixed

- Fixed horizontal scroll showing when resizing.

## [1.2] - 2020-04-29

In this release I am focusing on some quality of life changes and addressing issues reported by the community. I tried to make the design simpler and more efficient as well.

### Added

- Minimongo sidebar navigation ordered alphabetically and with counts.
- Add the Iosevka font as it is more space efficient in certain scenarios.
- Subscriptions tab listing all current subscriptions in real-time-ish.

### Changed

- The DDP log is now a virtualized list with INFINITE scrolling and new logs come at the top.
- Moved extension logs from top frame to background. NO MORE ANNOYING CONSOLE LOGS!!!
- Logs now have their interaction menu as a popover in order to be more space efficient.
- More space-efficient tabs and status bars.

### Fixed

- Small fixes and improvements in Treerinator (JSON Viewer).
- Show subscription name when ready as well.
- Fixed GitHub stats not persisting as they should.

## [1.1] - 2020-04-02

I had to take a small hiatus from development after the initial release, but now I am back with a few quality of life changes and additions. Also, I am attempting to fix an issue where some installations do not initialize and thus don't log the DDP messages, which also happens to be at least a quality of life change. Hope it works, as I could not reproduce the issue, but I added a bunch of logs just in case, I promise.

### Added

- [Issue #1](https://github.com/leonardoventurini/meteor-devtools-evolved/issues/1)
  Added ability to replay methods either from the logs or bookmarks.
- Added document count to collection navigator.
- Added Minimongo active collection clear button.
- Added GitHub buttons to make receiving feedback easier.
- Added long timestamp format on hover for logs which is useful for bookmarks.
- Added setting persistence, which means the filters will persist between sessions.
- Added about page with some basics and license information.

### Changed

- Adjusted the layout, so it is responsive to screens with less horizontal real-estate.
- Collection tags are now clickable.

### Fixed

- [Issue #2](https://github.com/leonardoventurini/meteor-devtools-evolved/issues/2)
  The extension now initializes from the content script, which means that we don't need the devtools panel open for initialization -- but we do need it for DDP logging.

## [1.0] - 2020-03-05

Initial release.

### Added

- Added DDP logging.
- Added DDP bookmarking.
- Added Minimongo browsing.
- Added search and pagination.
- Added a bunch of stuff really.
