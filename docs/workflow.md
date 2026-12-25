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

## Module 04 boundary

The working flow ends at reported. The form retains a submission key for unchanged retries while mounted. A reload clears the draft. Check saved history before starting another report. Fictional examples are separate from persisted reports.

## Modules 05 and 06

The demo now implements all incident and assignment transitions above with manual refresh. Changing availability affects future offers only. The citizen timeline shows public messages, including volunteer completion pending operator closure. Inventory settlement will be added with Module 08. AI suggestions and live events remain planned.

## Module 07

New locations appear after Refresh shelters when open. Full locations remain visible with a Full label. Closing hides the site on the next citizen refresh and preserves occupancy. Reopening restores the listing. A conflicting edit requires reopening the editor with current counts.

## Module 08

Operations may reserve after review, including during assignment and work. A shortage leaves the volunteer assignment unchanged. Release makes units available again. Consumption reduces both on-hand and reserved counts. Both actions settle a whole allocation. Operations must settle all outstanding reservations before closing a completed task. Refresh manually to see updates from other operators.

## Module 09

An operator can review immediately or wait for the advisory panel to update. Model timeouts and invalid output leave manual review available. An operator may retry a failed analysis while the report is unreviewed. Saving a review prevents late advice from changing the result. The operator reason remains internal.

## Module 10

The analytics panel selects reports by creation date and shows their current status and operator rating. The browser converts the inclusive last local calendar date to the next midnight for the exclusive API bound. A report resolved after the reporting range still contributes to that cohort. The median uses elapsed time from report creation to operator closure, excluding open reports and missing or negative intervals. AI suggestions do not count as operator ratings.

## Module 11

Connected dashboards refresh automatically. A report alerts operations. Offers alert the selected volunteer. Status changes alert the owner and other active operators. The actor receives no self-notification. Manual refresh is available during outages. Reconnection restores the current queue, report history, tasks and inbox from the API.
