# ResQNet

ResQNet connects citizens reporting emergencies, volunteers working on assignments and operations teams coordinating the response. The first target is a Smart India Hackathon demonstration using fictional incidents.

**Modules 01 through 13 implemented.** Guests can explore a fictional flood response at `/`. Signed-in users return to their dashboard. The local status page checks API and database readiness. No emergency reporting or dispatch is available.

## Start here

1. Follow a flood report through the [workflow](docs/workflow.md).
2. Review [project rules](PROJECT_RULES.md) and [architecture](docs/architecture.md) before choosing where code belongs.
3. Use the [database design](docs/database-schema.md) and [API contract](docs/api-specification.md) together when implementing a feature.
4. Track evidence of completion in the [implementation plan](IMPLEMENTATION_PLAN.md).

## Repository

| Path | Responsibility |
| --- | --- |
| frontend/ | Next.js pages, forms, maps and role dashboards |
| backend/ | FastAPI, PostgreSQL migrations, AI integration and events |
| docs/ | Design decisions and interface contracts |
| docker/ | Container configuration |
| scripts/ | Repeatable setup and maintenance utilities |
| .env.example | Proposed settings for local development |

## Local setup on Windows

Use Python 3.12 via uv and Node 24, uv, Docker Desktop with Linux containers and PowerShell. Start Docker Desktop first. From the repository root run the following on a fresh checkout.

```powershell
Set-Location backend
uv venv --python 3.12
uv pip install -r requirements.lock
Set-Location ../frontend
npm.cmd ci
Set-Location ..
./scripts/init-local.ps1
Set-Location backend
.venv/Scripts/python.exe -m alembic upgrade head
```

The setup script preserves existing local settings and generates a database password on first use. Keep backend/.env private. PostgreSQL uses loopback port 55432 and the resqnet_data volume. To restart the database run the setup script again.

In a terminal from backend run the API with reload enabled. This selects the selector event loop required by async psycopg on the tested Windows setup.

```powershell
.venv/Scripts/python.exe -m uvicorn main:app --reload --port 8000
```

From frontend in another terminal run npm.cmd run dev. Open http://localhost:3000 using localhost for the configured CORS origin. The API explorer is at http://localhost:8000/docs. Stop each server with Ctrl+C. From the root stop PostgreSQL with docker compose --env-file backend/.env -f docker/compose.yaml stop.

## Verification

From backend run .venv/Scripts/python.exe -m pytest -q and .venv/Scripts/python.exe -m alembic check. GET http://localhost:8000/api/v1/health returns 200 when revision tracking is initialized and 503 when unavailable. Revision 0001 establishes the version table only.

From frontend run npm.cmd run lint, npm.cmd run typecheck and npm.cmd run build. Stop the dev server before building. Use npm.cmd run start -- --hostname 127.0.0.1 to preview the build.

## Demonstration goal

A citizen submits one report. Operations reviews the report, assigns a volunteer and reserves supplies. The volunteer completes the task. Operations closes the incident and the citizen sees the updated timeline. The entire sequence must also work while the AI service is unavailable.




## Accounts and local testing

Open http://localhost:3000/signup to register a fictional citizen. Use a password of at least 12 characters and at most 72 UTF-8 bytes. All roles sign in at /login. Citizens land on /citizen. Staff land on /operations or /volunteer. See /status for diagnostics.

After migration 0009, run `.venv/Scripts/python.exe manage_staff.py owner` once from backend in a private terminal. Use a fresh email and a unique password. Only a trusted administrator should have shell and database access. The database allows one owner. There is no online admin registration. Sign in at /admin/login and review Volunteer applications in the operations dashboard. Refresh the list to see new requests. Existing staff do not gain owner rights.

Volunteers apply at /volunteer/signup with a name, email and password. Use /volunteer/login to check the decision. Pending and declined accounts cannot sign in. Verify the applicant separately before approval because email ownership is not verified.

The setup script generates JWT_SECRET_KEY for local use. COOKIE_SECURE=false is for local HTTP only. Before deployment use HTTPS, secure cookies and a reviewed origin configuration. Recovery, email verification and rate limiting remain future work. Run pytest against the local demo database only. Tests insert and remove temporary accounts.

## Citizen dashboard

Select View sample reports to browse four fictional examples. Expand a row to inspect its timeline. Search by ID, incident or location and combine with a status filter. Hide sample reports or reload to return to your saved history.

## Citizen reporting

Run the Alembic upgrade above on existing installations. On /citizen choose Report an incident. Use fictional details and either enter coordinates or select a point on the map. The optional map starts in Hyderabad and loads tiles from OpenStreetMap. A successful submission returns an ID. Expand a report to view details and its timeline. If the response is lost, retry unchanged in the same tab before reloading. Check history before resubmitting after a reload. No dispatch service is connected.

## Coordination demo

Use separate browser profiles for each role. Provision staff as described above. Volunteers start off duty. Go on duty, submit a fictional citizen report, then refresh the operations queue. Select the report, record priority and an internal reason, and offer it to a volunteer. Refresh tasks, accept, start and complete. Refresh the queue, verify completion and enter a public summary to resolve. Refresh citizen reports and expand the timeline. These views now update automatically while connected. Manual refresh remains available. All operators share one demo queue. No dispatch service is connected.

## Shelter management

Run the documented Alembic upgrade for existing installations. Sign in as operations, select Shelters and add a fictional location. Edit capacity, occupancy and open status as needed. Citizens can search open shelters by name or address, check the update time and follow an OpenStreetMap link. Refresh shelters to fetch changes. No reservation or admission is provided.

## Resource management

Use the Alembic upgrade above for an existing database. In Operations, open Inventory and add a stock item with a unit, depot and physical count. Edit stock to reconcile counts, including reserved supplies. On a reviewed or active incident, use Incident supplies to reserve a quantity. Release unused reservations or select Mark used and confirm to deduct the entire reservation. Split quantities into separate reservations when only part may be used. Refresh queue to see other operators' changes.

## Local advisory analysis

Apply migrations through 0007. Start Ollama locally (ollama serve if the desktop service is not running), then run ollama pull gemma3:1b once. FastAPI runs the worker during its lifespan. Backend settings OLLAMA_BASE_URL, OLLAMA_MODEL and OLLAMA_TIMEOUT_SECONDS default to http://127.0.0.1:11434, gemma3:1b and 45. Keep the endpoint local. The optional model is unnecessary for CI.

Use fictional information only. Basic filtering of links, email addresses and long numbers does not anonymize free text. Submit a new citizen report and refresh the Operations queue. Open the report to see the suggestion. Older unreviewed reports have a Request analysis button. A failed attempt can be retried before review. Choose a priority and record a reason independently, even if the model is unavailable. No AI result triggers dispatch or sets the incident priority.

## Incident analytics

Sign in as operations and select Analytics. All reports are included initially. Pick the last 7 or 30 days, or apply a custom reporting range including both local calendar dates. Select a status or priority bar to narrow both charts. Select the same bar again to clear it. Reset filters restores all records. Refresh analytics retrieves current counts independently of the queue.

## Live dashboard notifications

Install the updated backend requirements and apply migrations through 0008 before starting FastAPI. The browser derives the WebSocket URL from NEXT_PUBLIC_API_BASE_URL. Use localhost consistently and allow the frontend origin in CORS_ORIGINS. Proxies must forward WebSocket upgrades. HTTPS uses WSS.

Use separate browser profiles for each role. Submit a report and watch the Operations queue. Offer it to an on-duty volunteer and check the volunteer bell. The citizen receives status messages through resolution. Use Unread only, Mark read or Mark all read. After a disconnect the browser retries and reloads the current state. Notifications are in-app only. No emergency services are contacted.
