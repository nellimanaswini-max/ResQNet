# ResQNet implementation plan

**Current state** — Local integration checks passed. Next milestone is deployment preparation.

Work in order. Before starting a module, confirm its acceptance criteria. Record the commit, checks run and outstanding limitations when marking it complete. Use the [workflow](docs/workflow.md) as the integration test.

| # | Module | Evidence required for completion | State |
| --- | --- | --- | --- |
| 01 | Foundation | Clean install, web shell, API health check, database connection, first migration, lint and test commands documented | Complete |
| 02 | Authentication | Citizen signup, managed staff accounts, login, refresh, logout and role isolation tests | Complete |
| 03 | Citizen dashboard | Own reports only, empty state and accessible navigation. Use fixtures until 04 | Complete |
| 04 | Reporting | Form, map and manual coordinates, persisted report, retry protection and citizen timeline | Complete |
| 05 | Operations | Filter queue, review priority manually, assign available volunteer and close eligible incident | Complete |
| 06 | Volunteers | Update availability, accept or decline, start and complete own assignment. Verify citizen timeline | Complete |
| 07 | Shelters | Operations updates capacity safely. Citizens see open shelters and last update | Complete |
| 08 | Resources | Reserve, release and consume inventory. Concurrent requests cannot overbook | Complete |
| 09 | AI | Review suggestions, record overrides and demonstrate manual fallback on model timeout | Complete |
| 10 | Analytics | Filter counts and resolution times by date. Reconcile with known fixture totals | Complete |
| 11 | Notifications | Role-filtered events, read status and recovery after disconnect | Complete |
| 12 | Public site | Landing page, role entry points and clear demo notice on mobile and desktop | Complete |
| 13 | Integration | Run all role journeys, permission checks, keyboard navigation and failure scenarios | Complete |
| 14 | Deployment | Verify staging configuration, migrations, backups, restore, rollback and smoke tests | Next |

## Decisions before implementation

- Foundation — confirm hosting, supported dependency versions and development environment.
- Authentication — name the staff account administrator and define account recovery.
- Operations — confirm who can access each jurisdiction and how priority levels are assigned.
- Before any real deployment — agree data retention, incident escalation, monitoring ownership and operational review. Demo acceptance alone does not authorize real dispatch.

## Module 01 verification

Next.js production build, lint and type checks passed. Two API tests passed with a TestClient deprecation warning. PostgreSQL 16 reached Alembic revision 0001. Live health returned HTTP 200 and the status page served successfully. Windows requires the documented reload command. Browser interaction remains unverified. ESLint 9 emitted a support warning. No commit created.



## Module 02 verification

Revision 0002 applied. Alembic check, five API tests, lint, type check and build passed. Edge at mobile width verified registration, sign-in, reload, citizen access, operations denial, logout and repeat login. Existing TestClient warning remains. No commit created.

## Module 03 verification

Lint, type checks, production build and five backend tests passed. Edge verified empty history, optional fixtures, timeline, search, filters, preview dialog, reload and logout. Checked horizontal overflow at 320, 390 and 1280 pixels. No incident API yet.

## Module 04 verification

Revision 0003 applied and checked. Six backend tests passed, including ownership and concurrent retries. Lint, type checking and production build passed. Edge verified map loading and selection, manual coordinates, validation, retry after a lost response, persistence and responsive history. The existing TestClient warning remains.

## Modules 05 and 06 verification

Migration 0004 applied and checked. Seven backend tests passed including concurrent assignment, decline, reassignment, privacy and closure. Frontend lint, type checking and production build passed. Edge verified the three-role journey through public resolution. Existing TestClient warning remains.

## Module 07 verification

Revision 0005 applied and checked. Eight backend tests passed including concurrent edits, permissions and occupancy limits. Frontend lint, type checks and production build passed. Edge confirmed creation, occupancy changes, full status, closure and reopening across desktop operations and mobile citizen views. Existing TestClient warning remains.

## Module 08 verification

Revision 0006 applied and checked. Nine backend tests passed, including concurrent reservation, insufficient stock, duplicate retry, settlement and closure. Frontend lint, type checking and production build passed. Edge verified the three-role flow with stock adjustment, release, consumption and closure. Existing TestClient warning remains.

## Module 09 verification

Revision 0007 applied and checked. Eleven tests passed including simulated timeout, late result, matching, override and role isolation. Existing TestClient warning remains. Lint, type check and build passed. Edge verified a live Gemma 3 suggestion, operator override, assignment and resolution with fictional data. These checks do not establish triage accuracy.

## Module 10 verification

All 12 backend tests passed, including role restrictions, report-date boundaries, known totals, odd and even medians, null priorities and empty results. Existing TestClient warning remains. Lint, type checking and production build passed. Edge verified date validation, chart filtering, reset, empty states and layout at 320, 390 and 1280 pixels. No migration required.

## Module 11 verification

Revision 0008 applied and checked. Fifteen backend tests passed, including WebSocket rejection, recipient filtering, idempotent read status and unread counts. Existing TestClient warning remains. Frontend lint, type checks and build passed. Edge verified automatic dashboard updates, a missed assignment after reconnect, single and bulk read status, persistence and resolution with three profiles.

## Module 12 verification

Frontend lint, type checking and production build passed. Edge verified the fictional walkthrough, mobile menu dismissal, role links and signed-in redirects for all three roles. No horizontal overflow at 320, 390, 768, 1024 or 1440 pixels.

## Module 13 verification

Tested application revision 24b5aeb locally. All 15 backend tests passed with one Starlette TestClient deprecation warning. The [Edge journey](docs/workflow.md#local-integration-check) passed twice. Keyboard coverage is limited to sign-in controls. Staging remains unverified.
