# ResQNet

ResQNet connects citizens reporting emergencies, volunteers working on assignments and operations teams coordinating the response. The first target is a Smart India Hackathon demonstration using fictional incidents.

**Modules 01 and 02 implemented.** The local status page checks API and database readiness. No emergency reporting or dispatch is available.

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

Open http://localhost:3000/signup to register a fictional citizen. Use a password of at least 12 characters and at most 72 UTF-8 bytes. All roles sign in at /login. The role pages are protected shells. See /status for diagnostics.

From backend, an administrator can run .venv/Scripts/python.exe manage_staff.py volunteer or .venv/Scripts/python.exe manage_staff.py operations and answer the prompts. No default staff accounts are installed.

The setup script generates JWT_SECRET_KEY for local use. COOKIE_SECURE=false is for local HTTP only. Before deployment use HTTPS, secure cookies and a reviewed origin configuration. Recovery, email verification and rate limiting remain future work. Run pytest against the local demo database only. Tests insert and remove temporary accounts.
