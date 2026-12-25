# PostgreSQL schema proposal

Use UUID v4 primary keys named `id` and UTC `timestamptz` fields `created_at` and `updated_at` on every table. Fields ending in `_id` reference the named entity or user as specified below. A question mark means nullable. Use text with check constraints for the state values in the [workflow](workflow.md).

## Entities

| Table | Core columns | Constraints and relationships |
| --- | --- | --- |
| users | email, password_hash, display_name, role, active, deleted_at? | Unique normalized email. Role is citizen, volunteer or operations |
| sessions | user_id, refresh_digest, expires_at, revoked_at? | Unique digest. Revoke on logout |
| volunteers | user_id, available, skills text[] | Unique user with volunteer role |
| incidents | citizen_id, category, description, latitude, longitude, location_label, status, priority?, reviewed_by?, review_reason?, resolved_at?, public_summary?, version | Citizen and reviewer reference users. Coordinates within ±90 and ±180 respectively. Version starts at 1 |
| analyses | incident_id, state, model, suggested_priority?, rationale?, attempts | One job per report. State queued, running, ready or failed |
| assignments | incident_id, volunteer_id, assigned_by, status, completed_at? | Volunteer references volunteers. Assigner references users |
| shelters | name, address, latitude, longitude, capacity, occupied, is_open, version | Integer occupancy between zero and capacity |
| resources | name, unit, depot, on_hand, version | Unique name, unit and depot combination. Nonnegative integer stock |
| allocations | incident_id, resource_id, allocated_by, quantity, status | Positive integer quantity. Allocator references users |
| incident_events | incident_id, actor_id?, event_type, status, public_message?, internal_note? | Actor references users. Null for system events. Append only |
| notifications | user_id, event_id, read_at? | Event references incident_events. Unique recipient and event |
| request_keys | user_id, operation, request_key, payload_digest, result_id, expires_at | Unique user, operation and key. Result UUID identifies the created object by operation |

Priority values are `low`, `medium`, `high` and `critical`. Only the review action sets incident priority. Store operator reasoning separately from model output. Users can report multiple incidents. Each incident has a history of assignments, events and allocations.

## Consistency rules

1. Index foreign keys, incident status with creation time, citizen with creation time and unread notifications by recipient. Use explicit RESTRICT on referenced records and CASCADE for user sessions. Deactivate users with historical records.
2. Use partial unique indexes on incident and volunteer IDs separately for assignments in offered, accepted or in_progress states. Lock the affected records before validating availability.
3. Available quantity equals on_hand minus the sum of reserved allocations. Lock the resource row before checking stock. Consumption reduces on_hand and closes the reservation together. Release closes it without reducing stock. Reject repeated settlement.
4. Check the supplied version on incident, shelter and stock changes. Increment on success. Write incident events and recipient notifications in the same transaction as the change. Roll back all writes on failure.
5. Reserve a request key and save its result atomically. Equal retries return the original result. A changed payload with the same key is a conflict. Proposed retry window is 24 hours.

## Migration checks

Create users first, then volunteers, incidents and inventory, then dependent records. Review each Alembic revision for constraints and indexes. Test a clean upgrade and upgrade from the previous revision against a disposable database. Verify rollback or a documented restore path. Keep synthetic fixtures separate from migrations.
## Module 02

Revision 0002 creates users and sessions. Remaining tables are planned. Staff identity is stored in users until volunteer profiles are introduced.

## Module 04

Revision 0003 adds incidents and incident_events. Each incident stores its request_key with a unique constraint on citizen_id and request_key. Keys persist for the life of the row instead of expiring after 24 hours. The initial event and report commit together. Review and closure fields and general request_keys are deferred.

## Revision 0004

The demo stores availability directly on users, default false. Assignment volunteer_id references a volunteer user. Active partial unique indexes enforce one open task per incident and per volunteer. The assignment stores request_key and request_version for retries. Incidents gain reviewed_by, review_reason, resolved_at and public_summary. The internal reason and reviewer ID are excluded from citizen responses.

## Revision 0005

Shelters have positive capacity, integer occupancy between zero and capacity, bounded coordinates and an indexed is_open flag. Updates lock the row, check version and increment it. Remaining places are calculated on read and reported as zero when closed.

## Revision 0006

Resources are unique by name, unit and depot. Allocations reference the incident, resource and operator. Each stores the original incident version and a request key unique per operator. Reservation locks the incident then the resource before computing remaining stock. Settlement locks the incident, allocation and resource and changes the balance in one transaction.

## Revision 0007

One analyses row per new incident, deleted with the incident. States are queued, running, ready, failed or skipped. An older report without a row reads as unavailable. The nullable decision records matched, overridden or manual. The human priority, reviewer and reason remain on incidents.

## Revision 0008

Notifications reference users and incident events with cascading deletion. The unique recipient and event pair prevents duplicate alerts. The inbox index groups by recipient, read timestamp and creation time. Only events recorded after this migration generate notifications.
