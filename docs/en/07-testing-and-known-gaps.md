# 7. Testing Status and Known Gaps

## 7.1. Available Testing Evidence

Based on the tests executed in the project's development environment, the current status is as follows:

- The complete backend automated test suite was executed successfully, with **496 tests passing (OK)**.
- The Django system check was executed successfully and reported no issues.
- The frontend production build was completed successfully using `npm run build`.
- Automated tests have been implemented for different parts of the project, including employees, expenses, guest requests, housekeeping, maintenance, reservations, and other modules.
- The backend dependency manifest was created at `backend/requirements.txt`, and dependency installation was verified successfully.
- Database migration files are present in the project and were applied during test execution.

These results reflect the execution of tests in the development environment. Passing these tests does not guarantee that every possible defect has been identified or that the system has been fully validated in a production environment.

## 7.2. Items to Verify or Complete

| ID | Item | Recommended Action | Status |
|---|---|---|---|
| QA-01 | Automated test coverage | Review test coverage for all models, APIs, permissions, and core business rules | Further review required |
| QA-02 | Python dependency manifest | Create and verify `backend/requirements.txt` | Completed |
| QA-03 | Database migrations | Verify the presence and application of migration files in the test environment | Completed |
| QA-04 | `db.sqlite3` alongside PostgreSQL configuration | Determine the file's purpose and ensure that no sensitive or unnecessary data is stored in the repository | Review required |
| QA-05 | Logout and browser Back/Refresh behavior | Re-test logout, browser Back navigation, and redirection to the login page | Re-testing required |
| QA-06 | Role-based access control | Review the complete role-permission matrix and verify that restrictions are enforced at the backend level | Further review required |
| QA-07 | Environment configuration | Review `CORS_ALLOWED_ORIGINS`, `ALLOWED_HOSTS`, and security settings for the target environment | Review required before release |
| QA-08 | API contract documentation | Complete documentation of endpoints, methods, inputs, outputs, and response status codes | Further review required |

## 7.3. Test Scenarios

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

The scenarios above are items for further verification. They must not be considered successfully tested unless they have actually been executed and their results recorded.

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
| Status | `Pass`, `Fail`, `Blocked`, or `Not Tested` |
| Execution Date | Date and, when useful, time of execution |
| Evidence | Screenshot, terminal output, API response, or log |
| Notes | Errors, limitations, and corrective actions |

## 7.5. Reporting Rules

Test results must be based on actual execution and recorded evidence.

Passing automated tests demonstrates that the tested scenarios behaved as expected. However, automated test results do not replace manual verification of complete user workflows, security reviews, or testing in the target production environment.

Use the following statuses:

- `Pass`: The observed result meets the expected result.
- `Fail`: The observed result does not meet the expected result.
- `Blocked`: The test cannot be completed because of a missing dependency, environment problem, or another blocking condition.
- `Not Tested` or `Open`: The scenario has not yet been executed.

Do not claim that all tests pass or that system security has been fully verified unless the relevant tests have been executed and their results documented.

## 7.6. Conclusion

At the time of preparing this documentation, the backend automated test suite had completed successfully with 496 passing tests. The Django system check and frontend production build had also completed without errors.

Despite these positive results, additional verification is required before the final project release. Important areas include logout behavior, complete role-based access control, target-environment security settings, and end-to-end user workflows.

This document must be updated after each testing cycle to reflect actual results and any remaining issues.