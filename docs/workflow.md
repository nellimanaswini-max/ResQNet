# Response workflow

Use fictional information in this local demo. No emergency assistance is dispatched.

## Immediate response

1. A citizen submits a report. Every approved volunteer receives an in-app notification and the open board refreshes. No admin action is required. Existing reports from before migration 0011 stay outside this feed.
2. Volunteers see the description and approximate area. Newest first is the default. Priority and approximate distance are optional sorts. Location access is optional. A new report can have no priority yet.
3. Choose I can help and confirm. Multiple volunteers may join the same request, including while others are working. One active task per volunteer is allowed. Going on duty is only required to receive direct offers.
4. Joined volunteers see the exact location. They can post updates before or after completing their part until the citizen closes the report. Updates appear in the citizen timeline and on the volunteer board. Omit private information.
5. Only the reporting citizen chooses Help received and confirms closure. Outstanding assignments close without being counted as completed. Administrators can still settle stock reservations.

## Exceptions to test

- Retry a lost submission response with the same key and verify a single report.
- Join concurrently with two volunteers. Prevent duplicate participation by one person.
- Verify the request remains open after one volunteer finishes.
- Close the report while another volunteer is offline and verify their assignment closes on reconnect.
- Deny location permission and verify manual reporting and browsing remain available.

## Other journeys

Operations updates shelter occupancy and availability. Citizens see open sites with remaining capacity and the time of the last update. Display a full site as full. Availability does not guarantee admission.

Operations filters analytics by reporting date. Counts use distinct incidents. Resolution duration runs from report creation to citizen closure. Exclude open reports from duration calculations and show an empty state when none qualify.

## Reporting and optional coordination

An unchanged form retry retains its submission key while mounted. Reloading clears the draft. Admin review and direct offers can still be used before a volunteer joins. They are optional.

## Module 07

New locations appear after Refresh shelters when open. Full locations remain visible with a Full label. Closing hides the site on the next citizen refresh and preserves occupancy. Reopening restores the listing. A conflicting edit requires reopening the editor with current counts.

## Module 08

Operations may reserve after review, including during assignment and work. A shortage leaves the volunteer assignment unchanged. Release makes units available again. Consumption reduces both on-hand and reserved counts. Both actions settle a whole allocation. Citizen closure does not change inventory. Operations must still account for reserved supplies. Refresh manually to see updates from other operators.

## Module 09

An operator can review immediately or wait for the advisory panel to update. Model timeouts and invalid output leave manual review available. An operator may retry a failed analysis while the report is unreviewed. Saving a review prevents late advice from changing the result. The operator reason remains internal.

## Module 10

The analytics panel selects reports by creation date and shows their current status and operator rating. The browser converts the inclusive last local calendar date to the next midnight for the exclusive API bound. A report resolved after the reporting range still contributes to that cohort. The median uses elapsed time from report creation to citizen closure, excluding open reports and missing or negative intervals. AI suggestions do not count as operator ratings.

## Module 11

Connected dashboards refresh automatically. A report alerts operations. Offers alert the selected volunteer. Status changes alert the owner and other active operators. The actor receives no self-notification. Manual refresh is available during outages. Reconnection restores the current queue, report history, tasks and inbox from the API.

## Local integration check

Use a dedicated migrated local demo database with the API and frontend running on localhost ports 8000 and 3000. Install Edge and Node. Run from the repository root in PowerShell with the backend virtual environment configured.

~~~powershell
npm.cmd install --prefix tests/integration --no-save --package-lock=false playwright-core@1.66.1
Set-Location backend
.venv\Scripts\python -m pytest -q
.venv\Scripts\python ../tests/integration/run.py
~~~

The runner creates four temporary users and removes their records in a finally block. It checks keyboard sign-in, a lost save response and retry, two volunteers joining directly, shared updates, citizen closure and reconnect, timeline privacy and denied citizen access to operations. Run locally only. The browser check is separate from CI.
