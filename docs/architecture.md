# System architecture

Proposed design for the [implementation plan](../IMPLEMENTATION_PLAN.md). The [rules](../PROJECT_RULES.md) contain both application directory trees and the technology choices.

## Request path

```text
Browser / Next.js
  |-- Leaflet map -> configured OpenStreetMap tile provider
  |-- Axios over HTTP -> FastAPI router -> service -> SQLAlchemy -> PostgreSQL
  |-- WebSocket <------ authorized event publisher <--- committed events
                                                      |
Analysis worker -> pending analysis jobs in PostgreSQL
                -> local Ollama / Gemma 3 -> validated recommendation
```

PostgreSQL holds the authoritative incident state. React Context and hooks hold view state. After a mutation the client uses the returned object or reloads it. A WebSocket message prompts a refresh. A lost connection must never turn a pending request into a displayed success.

## Frontend boundaries

| Area | Responsibility |
| --- | --- |
| Public | Landing page, login and citizen registration |
| Citizen | Report form, own incident timeline and open shelters |
| Volunteer | Availability, assigned tasks and task progress |
| Operations | Queue, map, review, staffing, inventory, shelters and aggregate metrics |

Use literal URL segments inside Next.js route groups, for example `src/app/(citizen)/citizen/page.tsx`. Keep the public landing page at `/` for guests and redirect signed-in users to their dashboard. Load the map in a client component. Keep the report form and incident list usable when map tiles fail.

## Backend boundaries

The router validates input and resolves identity. The service checks permissions and state transitions, then writes changes and history in one transaction. Publish only committed changes. A background worker claims queued analysis jobs, sends only the minimum redacted description to Ollama and validates the structured response. Store the suggestion separately from the operator decision. Late responses cannot overwrite reviews.

## Reliability and deployment

- Begin with one API instance. Persist notifications before delivery. Add shared event distribution before scaling to multiple instances.
- Without WebSockets, show last refresh time and offer manual refresh. Without the database, fail writes visibly and retain unsent input in memory.
- Planned hosting uses Vercel for the web client and Render or Railway for FastAPI, with managed PostgreSQL. Keep the model on a private network reachable by the worker. A hosted worker cannot reach a developer laptop through localhost.
- Record request IDs, status, latency and worker failures. Exclude tokens, full descriptions and precise coordinates from logs. Test restore and rollback in staging.

See the [schema](database-schema.md) for persistence and [API](api-specification.md) for transport.

## Local analysis worker

The FastAPI lifespan starts one coroutine per process. It claims jobs with row locking and SKIP LOCKED, releases the transaction, then calls Ollama. Stale running jobs become eligible after the timeout plus 30 seconds. Completion checks attempt number and running state. Review locks the job and skips unfinished work. The model receives category and up to 1,200 filtered description characters. No structured address, coordinates or identity fields are sent. Free text may still contain identifying details.

## Module 11 delivery

PostgreSQL stores recipients and events in one transaction. A dedicated LISTEN connection in each API process receives transactional NOTIFY signals after commit. In-process queues forward only event types to authenticated sockets. Reconnection and queue overflow trigger a full resync. The durable inbox provides recovery for missed notifications. Other live updates such as inventory changes refresh the corresponding view without creating inbox entries.
