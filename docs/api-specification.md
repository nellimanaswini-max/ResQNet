# API contract proposal

Development base `http://localhost:8000/api/v1`. All paths below are relative to this base. No endpoints are deployed. Use JSON, UUIDs, UTC ISO 8601 timestamps and the [project response envelope](../PROJECT_RULES.md). All routes require a Bearer access token unless explicitly marked public or refresh-cookie access.

## Access and identity

| Method and path | Caller | Input and result |
| --- | --- | --- |
| GET /health | Public | Service readiness only. Return 503 if unavailable |
| POST /auth/register | Public | display_name, email, password → citizen profile. Reject role input |
| POST /auth/login | Public | email, password → access_token, expires_in, user and HTTP-only refresh cookie |
| POST /auth/refresh | Refresh cookie | Rotate session and issue fresh access token |
| POST /auth/logout | Refresh cookie | Revoke session and clear cookie |
| GET /users/me | Signed in | Own id, display_name, role and email |

POST /auth/volunteer accepts the same fields as citizen registration and returns pending with no session. Only the locally provisioned owner can GET /admin/applications or PATCH /admin/applications/{uid}/{decision} with approve or decline. Repeat decisions return 409. Check origin and CSRF protection on cookie-based writes. Never include password hashes or session digests in responses.

## Reports and dispatch

| Method and path | Caller | Input and result |
| --- | --- | --- |
| POST /incidents | Citizen | Example below → saved report |
| GET /incidents | Citizen or operations | Own reports or authorized queue. Filter by status, priority and category |
| GET /incidents/{id} | Owner, assigned volunteer or operations | Role-filtered details and chronological events |
| GET /incidents/{id}/analysis | Operations | Job state, suggestion and rationale when ready |
| PATCH /incidents/{id}/review | Operations | priority, review_reason, version → reviewed incident |
| GET /volunteers | Operations | Filter by available. Exclude busy volunteers when requesting available staff |
| PATCH /volunteers/me | Volunteer | available → own availability |
| POST /incidents/{id}/assignments | Operations | volunteer_id, version → offered assignment |
| GET /assignments | Volunteer | Own tasks and open community requests |
| PATCH /assignments/{id} | Assigned volunteer | status → updated task and incident status |
| PATCH /incidents/{id}/resolve | Reporting citizen | public_summary → resolved report |

Citizens receive public events only. Volunteers receive location and task details only while assigned. Recheck access on each request. Follow the [transition table](workflow.md) for allowed changes.

### Example report

Send `POST /incidents` with an `Idempotency-Key` header containing a client-generated UUID. Reuse that key on retries of the same submission. Also require it for assignment and allocation creation.

```json
{
  "category": "flood",
  "description": "Four people trapped by floodwater",
  "latitude": 12.97,
  "longitude": 77.59,
  "location_label": "Demo block A, north entrance"
}
```

Example 201 response

```json
{
  "success": true,
  "data": {
    "id": "d56e5806-51ea-42ed-8057-4af23723770a",
    "status": "reported",
    "priority": null,
    "version": 1,
    "created_at": "2026-08-02T09:00:00Z"
  },
  "message": "Report recorded in the demo.",
  "errors": null
}
```

## Shelters, resources and reporting

| Method and path | Caller | Input and result |
| --- | --- | --- |
| GET /shelters | Signed in | Open sites, remaining capacity and updated_at. Operations can include closed sites |
| POST /shelters | Operations | name, address, coordinates, capacity, occupied, is_open → site |
| PATCH /shelters/{id} | Operations | version and changed occupancy, capacity or open status → site |
| GET /resources | Operations | Stock by depot with reserved and available quantities |
| POST /resources | Operations | name, unit, depot, on_hand → stock item |
| PATCH /resources/{id} | Operations | version, on_hand → stock item. Preserve reservations |
| POST /incidents/{id}/allocations | Operations | resource_id, quantity, version of incident → reservation |
| GET /incidents/{id}/allocations | Operations | Reservations and settlement history |
| PATCH /allocations/{id} | Operations | status of released or consumed → allocation and updated balance |
| GET /analytics/summary | Operations | from inclusive, to exclusive → counts by status and priority, median resolution minutes |
| GET /notifications | Signed in | Own notifications, optional unread filter |
| PATCH /notifications/{id} | Recipient | read=true → read_at |

All coordinate pairs use `latitude` and `longitude`. Lists accept `page` starting at 1 and `limit` defaulting to 20, maximum 100. Return `data.items`, `page`, `limit` and `total` inside data. Sort newest first with ID as tie-breaker.

## Events and errors

Connect to `/api/v1/ws` on the API host. Use WSS outside local development. Send the access token in the first authentication frame. Allow no subscriptions before verification. Close expired sessions and reconnect after refreshing. Derive recipients on the server. On reconnect fetch unread notifications and refresh open records.

```json
{"type":"incident.updated"}
```

Use `incident.updated`, `assignment.updated` and `notification.created` as refresh signals. Omit private notes, names and coordinates. Reload authorized data after a signal.

Return 200 for reads and updates, 201 for creation, 400 for malformed requests, 401 for missing or expired identity, 403 for forbidden actions, 404 for absent or inaccessible records, 409 for state, stock or retry conflicts, 422 for invalid fields and 500 for unexpected errors. On 409 reload the affected record before resubmitting.

```json
{"success":false,"data":null,"message":"Only 3 kits remain available.","errors":["quantity_exceeds_available"]}
```

## Implemented in module 01

GET /api/v1/health is public. HTTP 200 returns data.database = ready. HTTP 503 returns null data and database_unavailable in errors. Module 02 implements all access and identity endpoints above. Other modules remain proposals.

## Module 02

GET /workspaces/{role} requires a Bearer token and returns the matching profile or 403. Refresh and logout require an allowed Origin, X-ResQNet header set to web and the HTTP-only refresh cookie. Access JWTs last 15 minutes. Refresh credentials rotate within a fixed seven-day session. Logout revokes that session.

## Module 04

Citizen access is implemented for POST /incidents, GET /incidents and GET /incidents/{id}. Operations and volunteer access are deferred. The list supports page and limit. Search and status filtering are currently client-side. Each result includes an events array ordered oldest first. A missing or unowned ID returns 404.

POST requires a UUID Idempotency-Key. Use category flood, fire, medical, food_water, shelter, blocked_road or other. Description requires 5–2000 characters and location_label 2–180. Both coordinates are required. The example above shows a subset of the returned fields. Repeating the same submission returns 201 with the existing record. Different content with the same key returns 409.

## Modules 05 and 06

Operations reads GET /operations/queue for items and available volunteers. Filtering is client-side. The combined queue replaces separate staff reads of /incidents and /volunteers for the demo. PATCH /incidents/{id}/review, POST /incidents/{id}/assignments and PATCH /incidents/{id}/resolve follow the table above. Use the latest incident version and a fresh assignment Idempotency-Key for each distinct offer. A stale write returns 409.

Volunteers use PATCH /volunteers/me with available, GET /assignments for their own availability and items, and PATCH /assignments/{id} with status. Only active tasks include location and description. Unknown or unowned tasks return 404. The separate citizen endpoints remain owner-only.

## Module 07

GET /shelters returns data.items for signed-in users. Only operations may set include_closed=true or write. POST requires name, address, latitude, longitude, capacity, occupied and is_open. PATCH requires version and one or more of capacity, occupied or is_open. Both return the saved listing with remaining, updated_at and version. Invalid occupancy returns 422. A stale version returns 409. Reload before editing again.

## Module 08

All six resource and allocation routes above require operations access. Lists return data.items. Stock counts are integers. PATCH /resources/{id} requires the current stock version. POST /incidents/{id}/allocations requires the current incident version and a UUID Idempotency-Key. A matching retry returns the same allocation ID. Conflicting keys, invalid state, insufficient availability, stale versions and repeated settlements return 409. Reservation and settlement increment the incident and stock versions. Reload both before further changes.

## Module 09

Only operations can GET /incidents/{id}/analysis. The response includes state, model, attempts, suggested_priority, rationale, decision and incident status. POST to the same URL queues an older or failed unreviewed report (202). Existing pending, ready or reviewed reports return 409. PATCH review optionally includes displayed_priority. A match with the stored suggestion lets the server compare the final selection and record matched or overridden. Missing or mismatched context records manual. Suggestions are advisory.

## Module 10

GET /analytics/summary requires operations access. Parameters are optional. Filter created_at by from (inclusive) and to (exclusive) ISO timestamps. Dates without an offset use UTC. Equal or reversed bounds return 422. The status and priority parameters may be combined. Priority unrated selects records with no operator rating.

The response contains total, by_status, by_priority, timed_resolutions and median_resolution_minutes. All groups include zero counts. The median is null if no resolved report has a valid duration. No individual reports or personal details are returned.

## Module 11

Send {"access_token":"<access token>"} within eight seconds of opening the socket. The server checks the browser origin, authenticates the session and derives audiences. Code 4401 indicates a new access token is needed. The first sync triggers an inbox and dashboard refresh. Heartbeats recheck the session after 20 idle seconds. Further signals include notification.read, roster.updated, stock.updated, shelter.updated and offline. No report content or credentials are sent in update frames.

GET /notifications returns items, unread_count and has_more. Use page, limit and unread=true to filter. PATCH /notifications/{id} with {"read":true} marks one item. PATCH /notifications with the same body marks all unread items for the signed-in account. A different recipient's ID returns 404.

## Volunteer discovery

GET /assignments returns the volunteer’s tasks and new unresolved community requests. Opportunities include description, category, helper count, shared updates and coordinates rounded to two decimal places. Active assignments also include exact locations. New reports send in-app notifications to approved volunteers.

POST /opportunities/{incident_id}/claim accepts the displayed version. Concurrent joins are allowed even when another volunteer has advanced the version. The server locks the report and checks current eligibility. Duplicate or conflicting participation returns 409.

POST /assignments/{task_id}/comments accepts a message of 1 to 450 characters from the assigned volunteer while the request is open and their task is accepted, in progress or completed. PATCH /incidents/{id}/resolve closes remaining active assignments and prevents new joins and comments. Only the reporting citizen can close.
