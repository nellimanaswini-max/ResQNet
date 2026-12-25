# ResQNet implementation plan

**Current state** — Foundation and authentication verified locally. Next milestone is the citizen dashboard.

Work in order. Before starting a module, confirm its acceptance criteria. Record the commit, checks run and outstanding limitations when marking it complete. Use the [workflow](docs/workflow.md) as the integration test.

| # | Module | Evidence required for completion | State |
| --- | --- | --- | --- |
| 01 | Foundation | Clean install, web shell, API health check, database connection, first migration, lint and test commands documented | Complete |
| 02 | Authentication | Citizen signup, managed staff accounts, login, refresh, logout and role isolation tests | Complete |
| 03 | Citizen dashboard | Own reports only, empty state and accessible navigation. Use fixtures until 04 | Next |
| 04 | Reporting | Form, map and manual coordinates, persisted report, retry protection and citizen timeline | Planned |
| 05 | Operations | Filter queue, review priority manually, assign available volunteer and close eligible incident | Planned |
| 06 | Volunteers | Update availability, accept or decline, start and complete own assignment. Verify citizen timeline | Planned |
| 07 | Shelters | Operations updates capacity safely. Citizens see open shelters and last update | Planned |
| 08 | Resources | Reserve, release and consume inventory. Concurrent requests cannot overbook | Planned |
| 09 | AI | Review suggestions, record overrides and demonstrate manual fallback on model timeout | Planned |
| 10 | Analytics | Filter counts and resolution times by date. Reconcile with known fixture totals | Planned |
| 11 | Notifications | Role-filtered events, read status and recovery after disconnect | Planned |
| 12 | Public site | Landing page, role entry points and clear demo notice on mobile and desktop | Planned |
| 13 | Integration | Run all role journeys, permission checks, keyboard navigation and failure scenarios | Planned |
| 14 | Deployment | Verify staging configuration, migrations, backups, restore, rollback and smoke tests | Planned |

## Decisions before implementation

- Foundation — confirm hosting, supported dependency versions and development environment.
- Authentication — name the staff account administrator and define account recovery.
- Operations — confirm who can access each jurisdiction and how priority levels are assigned.
- Before any real deployment — agree data retention, incident escalation, monitoring ownership and operational review. Demo acceptance alone does not authorize real dispatch.

## Module 01 verification

Next.js production build, lint and type checks passed. Two API tests passed with a TestClient deprecation warning. PostgreSQL 16 reached Alembic revision 0001. Live health returned HTTP 200 and the status page served successfully. Windows requires the documented reload command. Browser interaction remains unverified. ESLint 9 emitted a support warning. No commit created.



## Module 02 verification

Revision 0002 applied. Alembic check, five API tests, lint, type check and build passed. Edge at mobile width verified registration, sign-in, reload, citizen access, operations denial, logout and repeat login. Existing TestClient warning remains. No commit created.
