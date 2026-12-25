# ResQNet — Project Rules & Standards

> **This document is the permanent reference for all contributors.**
> Sections 1–10 carry forward the source repository standards. The directory trees describe planned files.
> Record proposed changes for review before adopting them. Section 11 is proposed for the new scaffold.

---

## 1. Architecture

### 1.1 Repository Structure

```
ResQNet/
├── frontend/          # Next.js 15 — App Router ONLY
├── backend/           # FastAPI — Python 3.11+
├── docs/              # Documentation only
├── docker/            # Container configuration only
├── scripts/           # Dev/ops utility scripts only
├── README.md
├── PROJECT_RULES.md
├── IMPLEMENTATION_PLAN.md
└── .env.example
```

### 1.2 Locked Rules

- **Never use Vite.** Never use Create React App (CRA).
- **Always use Next.js App Router.** Never use the Pages Router.
- **Never mix frontend and backend code.** They are completely separate applications.
- **Business logic lives in the backend.** Frontend only consumes APIs.
- **No monolithic files.** Every responsibility gets its own module.

---

## 2. Tech Stack (Frozen)

### Frontend

| Concern         | Technology                        |
|-----------------|-----------------------------------|
| Framework       | Next.js 15 (App Router)           |
| Runtime         | React 19                          |
| Language        | TypeScript (strict mode)          |
| Styling         | Tailwind CSS                      |
| UI Components   | Shadcn UI                         |
| Maps            | Leaflet + React-Leaflet + OpenStreetMap |
| Forms           | React Hook Form + Zod             |
| HTTP Client     | Axios (centralized instance)      |
| State           | React Context + useState/useReducer (no Redux unless approved) |

### Backend

| Concern         | Technology                        |
|-----------------|-----------------------------------|
| Framework       | FastAPI                           |
| Language        | Python 3.11+                      |
| ORM             | SQLAlchemy 2.x (async-compatible) |
| Migrations      | Alembic                           |
| Auth            | JWT via python-jose + bcrypt via passlib |
| Real-time       | WebSockets (FastAPI native)       |
| Validation      | Pydantic v2                       |
| Server          | Uvicorn                           |

### Infrastructure

| Concern     | Technology                              |
|-------------|----------------------------------------|
| Database    | PostgreSQL 15+                          |
| AI/LLM      | Ollama + Gemma 3 (local)               |
| Containers  | Docker + Docker Compose                |
| Frontend CD | Vercel                                 |
| Backend CD  | Render or Railway                      |
| DB Hosting  | Supabase or Railway PostgreSQL         |

---

## 3. Backend Architecture

### 3.1 Directory Structure

```
backend/
├── main.py                  # App entry point — registers routers, middleware, CORS
├── core/
│   ├── config.py            # Pydantic Settings — all env vars loaded here
│   ├── database.py          # SQLAlchemy engine, session factory, Base
│   ├── security.py          # JWT encode/decode, password hash/verify
│   └── dependencies.py      # FastAPI dependencies: get_db, get_current_user
├── models/
│   ├── __init__.py          # Imports all models (required for Alembic discovery)
│   └── [entity].py          # One file per database table
├── schemas/
│   ├── __init__.py
│   └── [entity].py          # Pydantic schemas: Base, Create, Update, Response
├── routers/
│   ├── __init__.py
│   └── [entity].py          # One router file per feature domain
├── services/
│   ├── __init__.py
│   └── [entity].py          # Business logic — called by routers
├── migrations/
│   ├── env.py               # Alembic environment config
│   └── versions/            # Auto-generated migration files
├── alembic.ini              # Alembic config file
├── requirements.txt         # Python dependencies
└── .env.example             # Backend env var template
```

### 3.2 Layer Responsibilities

| Layer     | Responsibility                                      | May Call        |
|-----------|-----------------------------------------------------|-----------------|
| Router    | HTTP handling, request validation, response shaping | Service only    |
| Service   | Business logic, orchestration                       | Model, external |
| Model     | Database schema definition                          | Nothing         |
| Schema    | Data validation and serialization                   | Nothing         |
| Core      | Cross-cutting infrastructure                        | —               |

**Routers never access the database directly. Always go through the service layer.**

---

## 4. Frontend Architecture

### 4.1 Directory Structure

```
frontend/
├── src/
│   ├── app/                     # Next.js App Router — pages and layouts
│   │   ├── (auth)/              # Route group: login, signup
│   │   ├── (citizen)/           # Route group: citizen-facing pages
│   │   ├── (operations)/        # Route group: ops center pages
│   │   ├── (volunteer)/         # Route group: volunteer pages
│   │   ├── layout.tsx           # Root layout
│   │   ├── page.tsx             # Root page (redirects based on role)
│   │   └── globals.css          # Global styles + Tailwind directives
│   ├── components/
│   │   ├── ui/                  # Shadcn UI components (auto-generated)
│   │   └── shared/              # Custom shared components
│   ├── lib/
│   │   ├── api.ts               # Axios instance with interceptors
│   │   ├── auth.ts              # Token storage and auth helpers
│   │   └── utils.ts             # General utility functions (cn, formatters)
│   ├── hooks/                   # Custom React hooks
│   ├── types/
│   │   ├── index.ts             # Domain types (User, Incident, etc.)
│   │   └── api.ts               # API request/response types
│   └── constants/               # App-wide constants
├── public/                      # Static assets
├── .env.example
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```

### 4.2 Routing Convention

| Route Group     | Path Prefix     | Access          |
|-----------------|-----------------|-----------------|
| `(auth)`        | `/login`, `/signup` | Public      |
| `(citizen)`     | `/citizen/*`    | Citizen role    |
| `(operations)`  | `/operations/*` | Ops Center role |
| `(volunteer)`   | `/volunteer/*`  | Volunteer role  |

---

## 5. Naming Conventions

### 5.1 Backend (Python)

| Element          | Convention              | Example                      |
|------------------|-------------------------|------------------------------|
| Files            | `snake_case`            | `incident_router.py`         |
| Classes          | `PascalCase`            | `IncidentService`            |
| Functions        | `snake_case`            | `get_incident_by_id()`       |
| Variables        | `snake_case`            | `current_user`               |
| Constants        | `UPPER_SNAKE_CASE`      | `MAX_FILE_SIZE_MB`           |
| DB Tables        | `snake_case` (plural)   | `incidents`, `users`         |
| Pydantic Schemas | `PascalCase` + suffix   | `IncidentCreate`, `IncidentResponse` |
| Env Variables    | `UPPER_SNAKE_CASE`      | `DATABASE_URL`               |

### 5.2 Frontend (TypeScript)

| Element          | Convention              | Example                      |
|------------------|-------------------------|------------------------------|
| Files (components)| `PascalCase.tsx`       | `IncidentCard.tsx`           |
| Files (utils/hooks)| `camelCase.ts`        | `useIncident.ts`, `api.ts`   |
| Files (pages)    | `page.tsx`, `layout.tsx`| Next.js convention           |
| Components       | `PascalCase`            | `IncidentCard`               |
| Hooks            | `use` prefix            | `useIncidents()`             |
| Types/Interfaces | `PascalCase`            | `Incident`, `ApiResponse`    |
| Constants        | `UPPER_SNAKE_CASE`      | `API_BASE_URL`               |
| CSS Classes      | Tailwind utility classes | —                           |

---

## 6. API Design Standards

### 6.1 URL Structure

```
/api/v1/{resource}              GET (list), POST (create)
/api/v1/{resource}/{id}         GET (detail), PUT (update), DELETE (remove)
/api/v1/{resource}/{id}/{sub}   Nested resources
```

### 6.2 HTTP Methods

| Method | Usage                        |
|--------|------------------------------|
| GET    | Read only. No side effects.  |
| POST   | Create a new resource.       |
| PUT    | Full update of a resource.   |
| PATCH  | Partial update.              |
| DELETE | Remove a resource.           |

### 6.3 Response Format

All API responses follow this envelope:

```json
{
  "success": true,
  "data": { },
  "message": "Optional human-readable message",
  "errors": null
}
```

Error responses:

```json
{
  "success": false,
  "data": null,
  "message": "Human-readable error",
  "errors": ["field-level", "validation errors"]
}
```

### 6.4 HTTP Status Codes

| Code | Usage                         |
|------|-------------------------------|
| 200  | Success (read/update)         |
| 201  | Created successfully          |
| 400  | Bad request / validation fail |
| 401  | Unauthenticated               |
| 403  | Forbidden (wrong role)        |
| 404  | Resource not found            |
| 422  | Unprocessable entity (Pydantic) |
| 500  | Internal server error         |

---

## 7. Database Standards

- **Primary keys**: UUID v4 (not auto-increment integers)
- **Timestamps**: All tables have `created_at` and `updated_at` (UTC, auto-managed)
- **Soft deletes**: Use `deleted_at` (nullable) instead of hard deletes where appropriate
- **Foreign keys**: Always explicitly defined with `ondelete` behavior
- **Indexes**: Add indexes on all foreign keys and frequently filtered columns
- **Migrations**: Every schema change goes through Alembic. Never manually alter tables.

---

## 8. Security Standards

- **Passwords**: Always hashed with bcrypt. Never stored in plain text.
- **JWT**: Access token (15 min TTL) + Refresh token (7 days TTL)
- **CORS**: Explicitly configured. No wildcard `*` in production.
- **Environment Variables**: No secrets in code. Always use `.env` files.
- **Input Validation**: All input validated by Pydantic (backend) and Zod (frontend).
- **Role-based Access**: Every protected route checks role via dependency injection.

---

## 9. Git Workflow

### Branch Naming

```
main              — production-ready code only
develop           — integration branch
feature/module-name  — new features
fix/bug-description  — bug fixes
```

### Commit Convention (Conventional Commits)

```
feat: add incident reporting endpoint
fix: resolve JWT expiration bug
chore: update requirements.txt
docs: update API specification
refactor: extract service layer from router
```

---

## 10. Development Rules

1. **One module at a time.** Never start the next module without completing the current one.
2. **No dead code.** Every file, class, and function must be used.
3. **No TODO comments in production code.** Either implement it or create a tracked issue.
4. **No hardcoded values.** All configuration goes through environment variables.
5. **All endpoints must be documented** in `docs/api-specification.md`.
6. **All schema changes must have a migration.** No manual DB alterations.
7. **Frontend never contains business logic.** Only UI and API calls.
8. **Always use TypeScript strict mode.** No `any` types.
9. **All components must be reusable.** No one-off inline styles or logic.
10. **Test your work before marking a module complete.**


## 11. Proposed product and review rules

- Keep all demo screens clearly labeled. Use fictional reports. Never imply that submitting a demo report sends emergency assistance.
- Enforce record ownership in the backend. Public signup creates citizens only. Keep staff provisioning separate. Restrict internal notes and exact locations to authorized users.
- Treat AI output as advisory. Require human review and record the operator decision. Never delay the queue while waiting for AI.
- Keep access tokens in memory and refresh cookies HTTP-only. Keep credentials out of logs, client bundles and committed files.
- Provide keyboard navigation, visible focus, labeled inputs and status text alongside colors. Include manual location entry and a list alternative to maps.
- Show loading, empty, failure and disconnected states. Preserve input after a failed save. Display success only after server confirmation.
- Test each feature across allowed and denied roles. Check mobile and desktop layouts, validation, retries and concurrent changes where relevant.
- Before merging, run type checks, lint, build, backend tests and relevant migration checks. Record actual results and update the API, schema, workflow and implementation tracker together.
