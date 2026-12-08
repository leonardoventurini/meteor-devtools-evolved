---
status: verified
project: meteor-devtools-evolved
project-root: /Users/leonardo/Repositories/meteor-devtools-evolved
created: 2026-12-08
updated: 2026-12-08
owner: extension-panel
supersedes:
  - specs/2026-09-05-ddp-playground.md
  - specs/2026-09-07-playground-workspace-tabs.md
  - specs/2026-09-10-playground-progressive-workspace.md
implementation:
  commits:
    - ca100c4
    - dc2ba13
    - 81c12d7
  pull-request:
---

# Feature Simplification and Lean DDP Playground

## Outcome

Reduce extension codebase size, bundle weight, and maintenance surface by retiring the Playground testing harness, isolated/authenticated Playground connections, unused `Popup.tsx`, and `HelpDrawer`/`PartnersGrid`/author portrait assets while keeping a lean single-workspace DDP Playground on active application connections.

## Problem and evidence

An inventory of `src/` (`16,761` LOC across `169` files) and `tests/` showed disproportionate complexity in non-core features:

- **Playground (`8,414` LOC / `50.2%` of `src/`, plus `6,554` LOC of tests)**: Nearly half of the codebase supports assertion builders, parameter matrices, saved cases/snapshots in a separate IndexedDB database, side-by-side comparisons, transfer redaction/import/export, and secondary `DDP.connect`/Accounts credential-reuse sockets.
- **Unused `Popup.tsx` and `HelpDrawer` / `PartnersGrid` (`334` LOC, `554 KB` JPEG, `@heroicons/react`)**: `src/Pages/Popup.tsx` is unmounted dead code; `PartnersGrid` renders one author card, adds `@heroicons/react` solely for that card, embeds `src/Assets/leonardoventurini.jpg` (`~28%` of the Chrome release archive), and duplicates the toolbar's `Star` and `Issues` links.

## Scope and non-goals

### In scope (retirements #1–#3)

1. **Playground testing harness (#1)**: Remove declarative expectation editors/evaluators, parameter matrices and scheduler, saved cases/snapshots (`PlaygroundDatabase` / `MeteorToolsPlaygroundDatabase`), comparisons, reviewed JSON export/import/transfer-mask review, and `Run` / `History` workspace tabs.
2. **Playground isolated and authenticated connections (#2)**: Remove secondary `DDP.connect` owned connections (`OwnedConnection.ts`, `ConnectionRegistry` ownership tracking) and Accounts session-reuse/credential plumbing (`Authentication.ts`).
3. **Unused `Popup.tsx`, `HelpDrawer`, `PartnersGrid`, portrait asset, and `@heroicons/react` (#3)**: Remove `Popup.tsx`, `HelpDrawer.tsx`, `PartnersGrid.tsx`, `src/Assets/leonardoventurini.jpg`, `PanelStore.isHelpDrawerVisible`, the `Help` toolbar action, and `@heroicons/react`.

### Preserved features

- **Lean DDP Playground**: Single-workspace request composer (`RequestEditor` with `Local wait timeout (ms)`), `EndpointInput` observed endpoint suggestions, `RunResults` with bounded in-memory run history (`100` runs / `20 MiB`), collapsible `Catalog` (`Browse observed endpoints`), passive draft loading from DDP logs and Subscriptions, `NoRetryCapability`, `SessionLedger` panel leases, `MethodAdapter`, and shared application `PublicationAdapter`.
- **Core DevTools**: DDP Inspector, Multi-connection selector, Minimongo browser and query drawer, Subscriptions, Performance, Bookmarks, Settings, and `Star` / `Issues` / `Reload` toolbar actions.

### Potential future direction (deferred candidates #4–#8)

These items remain untouched today and are recorded as candidates for future simplification rounds:

4. **Performance tab (`Performance.tsx`, `PerformanceStore.ts`, `MinimongoInjector.ts` prototype hooks — `182` LOC)**: Monkey-patches `Mongo.Collection.prototype` methods for a basic table that browser DevTools profilers largely supersede. Candidate for removal if prototype patching causes Meteor compatibility friction.
5. **Bookmarks tab & `dexie` (`Bookmarks.tsx`, `BookmarksStatus.tsx`, `BookmarkStore.ts`, `PanelDatabase.ts` — `158` LOC + `dexie` dependency)**: Duplicates Playground request replay and occupies a top-level sidebar tab. If retired, the five `SettingStore` filter booleans can move to `localStorage` or `chrome.storage.local` so `dexie` can be dropped completely.
6. **Dedicated Settings sidebar page (`Settings.tsx`, `DDPHistoryPolicy.ts` — `329` LOC + `storage` manifest permission)**: Maintains a whole sidebar page and reload dialog for a single startup-history radio toggle (`Show captured history` vs `Start from now`). Could be dropped or folded into a lightweight toolbar toggle, removing the `storage` permission if removed.
7. **Minimongo structured query drawer & persistence (`MinimongoQuery.ts`, `QueryPersistence.ts`, `MinimongoQueryDrawer.tsx` — `859` LOC)**: Moderate tradeoff. Minimongo already has collection search and JSON key/value filtering; users needing full Mongo selectors can use the DevTools Console (`Collection.find(...)`). Retain only while Compass-style in-panel querying remains a priority.
8. **Meteor 2.16 legacy compatibility fixture & Meteor 2 runtime branches (`devapp-2.16/`, 6-minute CI leg, callback/sync branches in `MeteorAdapter.ts`)**: Longer-term tradeoff. `devapp-2.16` generates recurring legacy dependency advisories (7 of the 38 advisories in the December 2026 BOMShield scan) and CI runtime cost. Retire once Meteor 2 support ends.

## Contracts

- **Command execution context (`Commands.ts`)**: `ExecutionContext` narrows strictly to `{ mode: 'application'; authentication: 'current' }`. `parseCommand` rejects `'isolated'`, `'anonymous'`, `'reuse'`, `sessionLabel`, and any unknown command keys with `TypeError`.
- **Run record (`RunRecord.ts`)**: `EvidenceSnapshot` lives directly in `RunRecord.ts`; `'connecting'` and `'authenticating'` phases are removed.
- **Connection registry (`ConnectionRegistry.ts`)**: Tracks live application connections only (`register`, `get`, `list`, `subscribe`, `patchConnectionFactory`). Owned-connection creation, disposal, and construction-time ownership tracking are removed.
- **Persistence**: `MeteorToolsPlaygroundDatabase` (`PlaygroundDatabase.ts`) is removed. Playground run history is strictly in-memory per panel session.
- **UI & package manifest**: `Navigation` offers `Star`, `Issues`, and `Reload` in the top toolbar (`Help` removed). `@heroicons/react` is removed from `package.json`.

## Design

```text
DDP Log / Subscription row ──(passive openDraft)──┐
                                                  ▼
Panel (Playground.tsx: single Run workspace)
  ├─ RequestEditor (target, kind, EndpointInput, EJSON params, waitMs)
  ├─ RunResults (in-memory RunRecord[], response JSON, Stop, Capture docs)
  └─ details > Catalog (observed endpoints per connection & kind)
        │
        ▼ (explicit Run: mode='application', authentication='current')
Bridge ──► PlaygroundRunner (SessionLedger lease + NoRetryCapability)
        └─► NativeProvider.resolveTarget(connectionId) ──► app Meteor connection
```

## Security and data

- Eliminates secondary `DDP.connect` connection construction and in-page `Accounts` credential reuse (`Authentication.ts`, `OwnedConnection.ts`).
- Stops opening `MeteorToolsPlaygroundDatabase` in IndexedDB and removes JSON import/export transfer parsing (`Records.ts`, `Pointer.ts`). Existing `MeteorToolsPlaygroundDatabase` data in user profiles is ignored without migration errors.
- Preserves `NoRetryCapability` (`retry !== false` guard on method execution), `SessionLedger` panel-lease isolation, and `Values.ts` EJSON validation.

## Acceptance criteria

- **AC1 (Lean Playground workspace)**: Opening Playground shows the request composer (`RequestEditor`), results (`RunResults`), and collapsible `Browse observed endpoints` (`Catalog`) without `Run` / `History` tabs, expectation builders, parameter matrices, saved cases/snapshots, comparison, or transfer review UI.
- **AC2 (Application-only execution & rejection of isolated commands)**: Method and subscription runs execute on the selected live application connection with `mode: 'application'` and `authentication: 'current'`; `parseCommand` rejects `isolated`, `anonymous`, and `reuse` inputs with `TypeError`.
- **AC3 (Passive draft loading)**: Selecting `Edit in DDP Playground` on a DDP log row or `Probe in Playground` on a subscription loads the draft into the Playground composer without auto-executing.
- **AC4 (Artifact & UI removal for #3)**: `Popup.tsx`, `HelpDrawer.tsx`, `PartnersGrid.tsx`, `src/Assets/leonardoventurini.jpg`, and `@heroicons/react` are absent from the codebase, dependencies, and packaged Chrome/Firefox builds, and the `Help` toolbar button is removed while `Star`, `Issues`, and `Reload` remain.
- **AC5 (Docs & spec alignment)**: Superseded Playground specs link here, deleted docs (`ddp-playground-format.md`, `ddp-playground-demo.md`) are removed, and `docs/ddp-playground.md`, `README.md`, `CONTRIBUTING.md`, and `CHANGELOG.md` match the shipped behavior.

## Risks and recovery

- **Users expecting saved Playground cases or isolated auth**: Documented as removed in `CHANGELOG.md` and `docs/ddp-playground.md`; reversible via Git history if any piece is ever resurrected.
- **Stale doc links**: Verified by grepping repository docs and running link/UI tests.

## Execution checklist

- [x] Author simplification spec with deferred #4–#8 future direction and mark superseded Playground specs
- [x] Drop unused `Popup.tsx`, `HelpDrawer`, `PartnersGrid`, portrait asset, and `@heroicons/react` (#3 — committed in `ca100c4`)
- [x] Drop Playground testing harness and isolated/authenticated connection plumbing (#1 & #2)
- [x] Update surviving unit/UI/E2E tests and documentation
- [x] Verify lint, typecheck, unit tests, Chrome/Firefox builds & validators, `web-ext lint`, UI tests, and audits

## Verification results

Local verification passed on 2026-12-08:

| Check                                                         | Result                                                                                                                             |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `corepack yarn install --immutable`                           | Passed (`YN0000: Done with warnings`, no lockfile drift)                                                                           |
| `corepack yarn lint`                                          | Passed (`0` errors)                                                                                                                |
| `corepack yarn typecheck`                                     | Passed (`tsc --noEmit`, `tests/e2e/tsconfig.json`, `tsconfig.playground.json`)                                                     |
| `corepack yarn test`                                          | Passed (`57` test files, `287` tests passed)                                                                                       |
| `corepack yarn build:chrome && corepack yarn validate:chrome` | Passed (`.output/chrome-mv3` `3.90 MB`, manifest valid; `leonardoventurini.jpg`, `HelpDrawer`, `PartnersGrid`, and `Popup` absent) |
| `corepack yarn build:firefox && validate:firefox`             | Passed (`.output/firefox-mv2` `3.90 MB`, manifest valid)                                                                           |
| `corepack yarn web-ext lint --source-dir .output/firefox-mv2` | Passed (`0` errors; `7` pre-existing minified `DANGEROUS_EVAL` notices)                                                            |
| `corepack yarn test:ui`                                       | Passed (`13` Playwright UI tests passed in `22.8s`)                                                                                |
| `corepack yarn audit && corepack yarn audit:all`              | Passed (`No audit suggestions`)                                                                                                    |
| Release archives (`wxt zip`) vs `v2.0.0-beta.3`               | Chrome `1,367,181` B (from `1,957,406` B), Firefox `1,367,279` B (from `1,957,504` B), Sources `248,251` B (from `864,478` B)      |

GitHub Actions CI verification passed on 2026-12-08 for `81c12d7` ([run `48135544369`](https://github.com/leonardoventurini/meteor-devtools-evolved/actions/runs/48135544369)):

| CI Job                              | Result                       |
| ----------------------------------- | ---------------------------- |
| `Verify & Audit`                    | Passed (`success`, `51s`)    |
| `devapp-3.5 Extension Integration`  | Passed (`success`, `3m12s`)  |
| `devapp-2.16 Extension Integration` | Passed (`success`, `16m20s`) |
