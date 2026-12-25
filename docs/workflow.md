# Response workflow

This proposed walkthrough doubles as a test scenario. Use fictional people and locations. Display a demo notice throughout the flow.

## One report across three roles

1. A citizen enters “Four people trapped by floodwater”, selects flood and confirms a location. The UI displays a report ID only after the server commits it.
2. The incident appears in the operations queue as `reported` immediately. Analysis may be pending, unavailable or ready. An operator can review it in every case.
3. The operator records a priority and reason. Any AI suggestion remains visible separately. The incident becomes `reviewed`.
4. Operations assigns an available volunteer. The volunteer sees a pending offer. Operations may reserve four water kits separately. If stock is insufficient, show the shortage and preserve the assignment.
5. The volunteer accepts and starts work. The citizen sees `in_progress` with a timestamp. Internal notes and volunteer contact details stay private.
6. The volunteer completes the task. Operations accounts for the kits and reviews the outcome before marking the incident `resolved`. The citizen sees the closure time and public summary.

## Transition rules

| Object | From | Action | Result |
| --- | --- | --- | --- |
| Incident | reported | Operations records priority | reviewed |
| Incident | reviewed | Operations assigns volunteer | assigned |
| Incident | assigned | Volunteer declines | reviewed |
| Incident | assigned | Accepted volunteer starts | in_progress |
| Incident | in_progress | Operations verifies completed task and settled stock | resolved |
| Assignment | offered | Assigned volunteer accepts or declines | accepted or declined |
| Assignment | accepted | Volunteer starts | in_progress |
| Assignment | in_progress | Volunteer finishes | completed |
| Allocation | reserved | Operations accounts for stock | released or consumed |

For the initial demo, allow one active volunteer per incident. A decline frees the volunteer and returns the report to the queue. Keep reservations visible until operations settles them. Acceptance alone leaves the incident assigned. Completion alone leaves it in progress. Resolved incidents are read-only.

## Exceptions to test

- Retry a submission after a lost response with the same request key. Show one incident.
- Have two operators assign the same volunteer. One succeeds and the other sees a conflict with refreshed availability.
- Deny location permission. Allow typed coordinates with a location description.
- Disconnect the citizen before closure. Reconnect and reload the authorized timeline.
- Attempt to read a different citizen's report. Return no report details.
- Stop the model. Verify that operations can review and resolve the report manually.

## Other journeys

Operations updates shelter occupancy and availability. Citizens see open sites with remaining capacity and the time of the last update. Display a full site as full. Availability does not guarantee admission.

Operations filters analytics by reporting date. Counts use distinct incidents. Resolution duration runs from report creation to operator closure. Exclude open reports from duration calculations and show an empty state when none qualify.
