# 7. Testing Status and Known Gaps

## 7.1. Purpose of This Section

This section describes the testing status of the Hotel Management System, the available testing evidence, known defects, and features that still require completion or further verification.

It distinguishes between implemented functionality, tested behavior, unresolved issues, and features intentionally postponed for future development.

## 7.2. Current Testing Status

Based on the recorded project testing results and the reviewed source-code version, the current status is as follows:

| ID | Area | Result | Description |
|---|---|---|---|
| QA-01 | Backend automated tests | Passed | The backend automated test suite was reported to have completed successfully with 496 passing tests (OK). |
| QA-02 | Django system check | Passed | `python manage.py check` completed without reporting issues. |
| QA-03 | Frontend production build | Passed | `npm run build` completed successfully. |
| QA-04 | Manual testing of main workflows | Performed | According to the project's testing report, the main workflows were tested without general errors; however, the logout-related issue remains unresolved. |
| QA-05 | Frontend automated tests | Not confirmed | No separate frontend automated-test script was identified in the reviewed version. |
| QA-06 | Final security and role-permission review | Pending | Access restrictions and security configuration must be reviewed before final delivery. |

### Interpretation of Testing Results

Successful automated tests indicate that the covered scenarios passed at the time of execution. However, they do not guarantee that every possible defect has been identified or that the system has been fully validated for production use.

Similarly, a successful production build confirms that the frontend can be compiled for production. It does not independently verify the correct behavior of every page or user workflow.

## 7.3. Known Issues and Remaining Work

The remaining items are divided into three categories.

### 7.3.1. Known Defects

| ID | Issue | Description | Status |
|---|---|---|---|
| BUG-01 | Logout and browser navigation | After logging out, using the browser's Back button to return to the dashboard may display a Global Error modal stating that authentication credentials were not provided, instead of redirecting the user to the login page. | Open; correction required |

**Expected behavior:**

- Authentication tokens must be removed after logout.
- The user must be redirected to the login page.
- Protected pages must not remain accessible after logout.
- Using Back or Refresh must not expose protected content or display an inappropriate error.
- If authentication credentials are missing or invalid, the user should be redirected to the login page.

### 7.3.2. Features Requiring Completion

| ID | Feature | Current Status | Recommended Action |
|---|---|---|---|
| GAP-01 | Guest QR Code workflow | The complete guest-facing frontend workflow for submitting room-related requests and reviews through a room-specific QR Code has not been implemented in the reviewed version. | Complete the QR Code workflow and connect it to the relevant guest-request and review APIs. |
| GAP-02 | Purchasing Active and History status grouping | The purchasing interface still requires completion of its status-based grouping according to the agreed project rules. | Display `PENDING` and `APPROVED` in Active, and `COMPLETED` and `REJECTED` in History. |
| GAP-03 | Final role-based access review | Role restrictions must be verified in both the frontend and, especially, the backend. | Test all roles and sensitive operations. |

The guest QR Code workflow must not require guests to create staff-system accounts or use an independent staff dashboard. Guests should be able to submit room-related service requests and reviews through the QR Code assigned to their room.

For purchasing, moving a request to the History view must not delete its database record. Historical requests must remain available for review and tracking.

### 7.3.3. Intentionally Deferred Features

| ID | Feature | Status | Description |
|---|---|---|---|
| DEF-01 | Reactivation of deactivated employee accounts | Deferred | Reactivating a deactivated employee account and issuing a new activation code are outside the current development scope. |

These items are not classified as critical defects. They are features intentionally postponed to a later development stage.

## 7.4. System Test Scenarios

The following scenarios are intended to evaluate the main functional areas of the system. Each scenario must be executed and its actual result recorded before it can be marked as passed.

### A. Authentication and Access Control

- Log in using valid and invalid credentials.
- Prevent access to private API endpoints without a valid token.
- Verify Access Token and Refresh Token behavior.
- Verify logout and token removal.
- Test browser Back and Refresh behavior after logout.
- Verify that each role can access only permitted pages and operations.
- Prevent unauthorized operations at the backend level.

### B. Room and Reservation Management

- Create and view room information.
- Create reservations using valid information.
- Reject reservations with invalid dates or information.
- Check overlapping reservation periods according to the system's business rules.
- Test guest check-in and check-out workflows.
- Verify room availability during housekeeping or maintenance.
- Verify that historical reservation records are retained.

### C. Housekeeping and Maintenance

- Create and track housekeeping tasks.
- Verify that staff can access their assigned tasks.
- Verify that housekeeping staff can view rooms without manually changing room statuses.
- Start and resolve maintenance tickets using an authorized role.
- Verify restrictions on maintenance staff operations.
- Check how maintenance and housekeeping statuses affect room availability.
- Verify that multiple maintenance tickets can be recorded for the same room.

### D. Inventory and Food Inventory

- Record stock increases and decreases.
- Verify inventory calculations after stock changes.
- Test low-stock notifications.
- Record and verify food expiry dates.
- Verify that unnecessary duplicate notifications are prevented.
- Verify role permissions for inventory operations.

### E. Purchasing and Expenses

- Create purchase requests.
- Test request approval and rejection by authorized roles.
- Test purchase request completion.
- Verify status grouping in Active and History.
- Record and view expense information.
- Verify the correct display of monetary values and number separators.

### F. Employees and Tasks

- Create and view employee records.
- Verify each employee's role and access level.
- Create and assign tasks.
- Start and complete tasks using authorized roles.
- Verify that employees can access tasks related to their responsibilities.
- Verify that completed task records are retained.

### G. Error Handling and User Interface

- Verify that API errors are displayed using understandable messages.
- Test frontend behavior when the server connection is unavailable.
- Verify authentication error handling.
- Ensure that error messages do not expose sensitive information.
- Test page behavior after Refresh.
- Verify that information is displayed correctly at different screen sizes.

## 7.5. Test Result Record Template

The following information should be recorded for each test:

| Field | Description |
|---|---|
| Test ID | Unique test identifier, such as `AUTH-01` |
| Objective | Purpose of the test |
| Preconditions | Required initial state and data |
| User Role | Role used during execution |
| Test Steps | Reproducible execution steps |
| Input Data | Data supplied during the test |
| Expected Result | Intended behavior |
| Actual Result | Observed behavior |
| Status | Test execution status |
| Execution Date | Date of execution |
| Evidence | Screenshot, terminal output, API response, or log |
| Notes | Additional details and corrective actions |

Use one of the following statuses:

- `Pass`: The actual result matches the expected result.
- `Fail`: The actual result does not match the expected result.
- `Blocked`: The test cannot be completed because of an environment issue or missing dependency.
- `Not Tested`: The test has not yet been executed.

## 7.6. Required Checks Before Final Delivery

Before the final project delivery and defense, the following activities should be completed:

1. Fix the logout and browser navigation issue.
2. Re-run authentication tests after the correction.
3. Perform a final backend permission review for all user roles.
4. Complete the Active and History status grouping in the purchasing module.
5. Decide whether the guest QR Code workflow is part of the final delivery scope and complete it if required.
6. Review security settings for the target environment.
7. Clean up unnecessary code and review the final project structure.
8. Complete the README, technical documentation, and user guide.
9. Prepare test evidence and screenshots required for the final report and project defense.

## 7.7. Conclusion

The current system includes a backend automated test suite that was reported to have completed successfully with 496 passing tests. The Django system check and frontend production build were also completed successfully.

Despite this progress, a known issue remains in logout and browser navigation behavior. The guest QR Code workflow and purchasing status grouping also require completion. Employee account reactivation has intentionally been postponed to a later development stage.

Before the project is finalized, all open items must be corrected or formally addressed, and the final test results must be recorded with supporting evidence.

**Document status:** Testing and known-gaps documentation draft

**Version:** 1.2

**Note:** This document must be updated after each testing cycle or software correction to reflect actual results.