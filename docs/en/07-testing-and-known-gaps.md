# 7. Testing Status and Known Gaps

## 7.1. Evidence Available in the Archive

Based on the inspected project files and currently available evidence:

- Many Django applications contain a `tests.py` file; however, the inspected files contain only Django's default placeholder scaffold, and no actual test classes or methods were observed in those files.
- No record of a complete test-suite execution, including detailed results or command output, is available in the supplied source archive.
- Manual tests reported during development should be documented before being included in the final report. Each record should include the execution date, environment, test steps, and actual result. A verbal summary alone is not sufficient evidence.

These observations describe the evidence available in the inspected files. They do not prove that no tests exist elsewhere in the project or its development environment.

## 7.2. Items to Verify or Complete

| ID | Item | Recommended Action | Status |
|---|---|---|---|
| QA-01 | No actual automated tests observed in the inspected files | Add model, API, permission, and core reservation-rule tests | Open |
| QA-02 | Authoritative Python dependency manifest missing from the archive | Recover or prepare and verify the dependency manifest from the actual project environment | Open |
| QA-03 | Migration files not observed in the archive | Check the original repository and restore valid migration files | Open |
| QA-04 | `db.sqlite3` included although the reported settings use PostgreSQL | Determine the file's purpose and check for sensitive data | Open |
| QA-05 | Logout and browser Back/Refresh behavior | Test logout, expired tokens, failed token refresh, and protected routes | Open until verified |
| QA-06 | Potential inconsistency between frontend and backend access control | Test role permissions at the API level | Open |
| QA-07 | Local development values in CORS and allowed-host settings | Review and configure settings for the target environment | Open |
| QA-08 | Incomplete API contract documentation | Document routes, methods, schemas, status codes, permissions, and error responses for each endpoint | Open |

## 7.3. Recommended Test Scenarios

### A. Authentication and Access Control

- Log in with valid and invalid credentials.
- Request a private endpoint without an authentication token.
- Test permitted and prohibited operations for every user role.
- Test access-token expiration and both successful and failed refresh attempts.
- Log out, then use the browser's Back or Refresh action on a protected page.
- Verify that private information is not displayed after logout.
- Verify how the application handles authentication and permission errors.

### B. Rooms and Reservations

- Reject reservations with invalid dates.
- Verify room-capacity restrictions.
- Prevent overlapping reservations according to the implemented business rules.
- Verify reservation behavior when a room is unavailable due to maintenance or housekeeping.
- Test the check-in and check-out workflow and associated reservation status changes.
- Verify housekeeping-task creation or follow-up after guest checkout, according to the implemented logic.

### C. Housekeeping and Maintenance

- Start and complete housekeeping tasks using an authorized role.
- Verify that staff can access only the tasks and related requests permitted for their role.
- Start and resolve maintenance tickets using an authorized role.
- Verify that unauthorized roles cannot perform restricted actions.
- Check how maintenance and housekeeping statuses affect room availability.

### D. Inventory and Purchasing

- Record inventory stock increases and decreases.
- Verify inventory calculations after stock movements.
- Test low-stock alerts.
- Test food-expiry handling and related notifications.
- Test the purchasing workflow, including approval, rejection, and completion.
- Verify role permissions for inventory and purchasing operations.

### E. Error Handling and Frontend Behavior

- Verify that API errors are converted into understandable user-facing messages.
- Test invalid or unexpected server responses.
- Check frontend behavior when authentication or network errors occur.
- Verify that unexpected errors do not expose sensitive information.

These are recommended test scenarios, not a record of tests already passed. Each scenario must be executed and documented before its result can be reported.

## 7.4. Test Record Template

Record the following information for each test:

| Field | Description |
|---|---|
| Test ID | Unique identifier, such as `AUTH-01` |
| Objective | Feature or behavior being tested |
| Preconditions | Required initial state and data |
| User Role | Role used to execute the test |
| Steps | Reproducible test procedure |
| Input Data | Data supplied during execution |
| Expected Result | Intended behavior |
| Actual Result | Behavior observed during execution |
| Status | `Pass`, `Fail`, or `Blocked` |
| Execution Date | Date and, when useful, time of execution |
| Evidence | Screenshot, terminal output, API response, or log |
| Notes | Errors, limitations, and corrective actions |

## 7.5. Reporting Rules

Test results must be based on actual execution and recorded evidence.

- Use `Pass` when the observed result meets the expected result.
- Use `Fail` when the observed result does not meet the expected result.
- Use `Blocked` when a test cannot be completed because of a missing dependency, environment problem, or other blocking condition.
- Use `Not Tested` or `Open` for scenarios that have not yet been executed.

Do not claim that all tests pass or that system security has been fully verified unless the relevant tests have been executed and their results documented.

## 7.6. Conclusion

Before the final project release, the automated and manual testing process should be completed, identified defects should be addressed, and results should be recorded for critical workflows. Priority areas include authentication, role-based authorization, reservations, and operational workflows.

This document must be updated after each testing cycle to reflect actual results and any remaining issues.