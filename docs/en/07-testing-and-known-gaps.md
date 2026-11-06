# 7. Testing Status and Remaining Work

## 7.1. Purpose of This Section

This section describes the testing status of the Hotel Management System, the available technical evidence, identified issues, and items that still require verification or completion.

It distinguishes between implemented features, tested behavior, resolved defects, and remaining work to accurately represent the current state of the project.

## 7.2. Current Testing Status

Based on the recorded project test results and the reviewed source-code version, the current status is as follows:

| ID | Area | Result | Description |
|---|---|---|---|
| QA-01 | Backend automated tests | Passed | The backend automated test suite completed successfully with 774 passing tests (OK). |
| QA-02 | Django system check | Passed | `python manage.py check` completed without reporting issues. |
| QA-03 | Frontend production build | Passed | `npm run build` completed successfully. |
| QA-04 | Manual authentication testing | Passed | Invalid login, token refresh, logout, token removal, and post-logout navigation scenarios were tested successfully. |
| QA-05 | Frontend automated tests | Not confirmed | A separate frontend automated-test script was not confirmed in the reviewed version. |
| QA-06 | Backend security and role-permission review | Performed | A security audit covering 17 backend modules was completed. Deployment-specific security settings still require review for the target server. |

### Interpretation of Testing Results

Successful automated tests indicate that the covered scenarios passed at the time of execution. However, they do not guarantee that every possible defect has been identified or that the system has been fully validated for production use.

A successful production build confirms that the frontend can be compiled for production. It does not independently verify the correct behavior of every page or user workflow.

Manual authentication tests cover only the specific scenarios listed in Section 7.3.1 and should not be interpreted as confirmation that every system workflow has been tested.

## 7.3. Issues and Remaining Work

Items in this section are divided into three categories.

### 7.3.1. Resolved Defects

| ID | Issue | Description | Status |
|---|---|---|---|
| BUG-01 | Logout and browser navigation | After logout, using the browser's Back button must not expose protected content or display an authentication error modal. | Resolved; manual testing passed |

**Manual authentication test results:**

| ID | Scenario | Result |
|---|---|---|
| AUTH-01 | Login with an incorrect password | Passed; login was rejected and an appropriate error message was displayed. |
| AUTH-02 | Remove the Access Token and use the Refresh Token | Passed; a new access token was obtained successfully. |
| AUTH-03 | Log out and use the browser's Back button | Passed; the user remained on the Login page. |
| AUTH-04 | Remove tokens during logout | Passed; both `access_token` and `refresh_token` were removed. |
| AUTH-05 | Access the Dashboard URL directly after logout | Passed; the user was redirected to the Login page. |

These results confirm that the authentication and post-logout navigation flows behaved as expected in the tested scenarios.

### 7.3.2. Implemented Features Requiring Additional Test Evidence

| ID | Feature | Implementation Status | Remaining Action |
|---|---|---|---|
| QA-GAP-01 | Guest QR Code workflow | Implemented | Perform end-to-end testing of QR generation, token validation, guest request submission, and review submission. |
| QA-GAP-02 | Purchasing Active and History grouping | Implemented | Record test evidence for status grouping and historical record retention. |
| QA-GAP-03 | Role-based access control | Backend audit completed | Record final evidence for role-access scenarios and verify frontend behavior for different roles. |

#### Guest QR Code Workflow

The guest QR Code workflow has been implemented in the current project version. Guests do not need a staff account or access to the internal staff dashboard to use this functionality.

The implemented functionality includes:

- Generating a room-specific QR Code.
- Generating and validating a signed token associated with the room.
- Allowing guests to submit room-service requests.
- Allowing guests to submit reviews through the guest interface.
- Providing a tracking code for submitted requests.

Although these features have been implemented, the complete end-to-end workflow must still be tested and its results documented. Therefore, this functionality is classified as implemented but requiring additional test evidence, rather than unimplemented.

#### Purchasing Status Grouping

The purchasing interface groups requests according to their status:

| Section | Request Status |
|---|---|
| Active | `PENDING` and `APPROVED` |
| History | `COMPLETED` and `REJECTED` |

Moving a request to the History section does not mean deleting its database record. Request information must remain available for historical review and tracking.

This grouping was identified in the reviewed frontend implementation. Practical test results and evidence of historical record retention should still be documented as part of quality assurance.

### 7.3.3. Intentionally Deferred Features

| ID | Feature | Status | Description |
|---|---|---|---|
| DEF-01 | Reactivation of deactivated employee accounts | Deferred | Reactivating a deactivated employee account and issuing a new activation code are outside the current development scope. |

This item is not classified as a critical defect. It has intentionally been postponed to a later development stage.

## 7.4. System Test Scenarios

The following scenarios are intended to evaluate the main functional areas of the system. Each scenario must be executed and its actual result recorded before it can be marked as passed.

### A. Authentication and Access Control

- Log in using valid and invalid credentials.
- Prevent access to private API endpoints without a valid token.
- Verify Access Token and Refresh Token behavior.
- Verify Refresh Token rotation and the validity of the new token.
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
- Verify that historical request records are retained.
- Record and view expense information.
- Verify the correct display of monetary values and number separators.

### F. Employees and Tasks

- Create and view employee records.
- Verify each employee's role and access level.
- Create and assign tasks.
- Start and complete tasks using authorized roles.
- Verify that employees can access tasks related to their responsibilities.
- Verify that completed task records are retained.

### G. Guest Requests and QR Code

- Generate a room-specific QR Code.
- Verify QR token validity.
- Reject invalid or tampered tokens.
- Verify that the token is associated with the correct room.
- Submit guest service requests without requiring a staff account.
- Verify the request tracking code.
- Submit a review through the guest interface.
- Verify request and review restrictions according to the system's business rules.

### H. Error Handling and User Interface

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

## 7.6. Remaining Checks Before Final Delivery

Before final project delivery and defense, the following activities should be completed:

1. Perform end-to-end testing of the guest QR Code workflow.
2. Record practical test evidence for Active and History grouping in the purchasing module.
3. Complete the documentation of role-based access test evidence.
4. Execute additional tests for the main system workflows and record actual results.
5. Review security settings for the target deployment environment.
6. Clean up unnecessary code and review the final project structure.
7. Complete the README, technical documentation, and user guide.
8. Prepare screenshots and test evidence required for the final report and project defense.

**Deployment configuration note:** Some warnings from `python manage.py check --deploy` in the local development environment are expected because `DEBUG` is enabled and HTTPS-specific settings and secure-cookie options are not configured for local development. These settings must be configured for the actual deployment environment after HTTPS has been validated. A successful local check does not constitute production security approval.

## 7.7. Conclusion

The current system includes a backend automated test suite that completed successfully with 774 passing tests. The Django system check and frontend production build were also completed successfully.

The previous logout and browser navigation issue has been resolved, and five manual authentication scenarios have passed.

The guest QR Code workflow and purchasing status grouping have also been implemented in the current version. However, additional test evidence for these workflows is still required.

The backend module security audit has been completed, while deployment-specific security settings must still be reviewed according to the target infrastructure.

Reactivation of deactivated employee accounts has intentionally been postponed to a later development stage.

Therefore, compared with the previous documentation version, the project has progressed considerably. The remaining work primarily involves completing test evidence, reviewing the deployment environment, and preparing the final documentation.

**Document status:** Updated testing and remaining-work report

**Version:** 1.3

**Last updated:** 2026-11-05

**Note:** This document must be updated after each testing cycle or software correction to reflect actual results.