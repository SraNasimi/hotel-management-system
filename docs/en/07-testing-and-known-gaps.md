# 7. Testing Status and Remaining Work

## 7.1. Purpose of This Section

This section describes the testing status of the Hotel Management System, the available technical evidence, identified issues, and items that still require verification or completion.

It distinguishes between implemented features, tested behavior, resolved defects, and remaining work to accurately represent the current state of the project.

## 7.2. Current Testing Status

Based on the latest project validation performed on 2026-11-29, the status is as follows:

| ID | Area | Result | Description |
|---|---|---|---|
| QA-01 | Backend automated tests | Passed | The backend automated test suite, containing 983 tests, ran successfully. |
| QA-02 | Django system check | Passed | `python manage.py check` completed without reporting issues. |
| QA-03 | Frontend production build | Passed | `npm run build` completed successfully. TypeScript checks passed and all 23 application routes were generated. |
| QA-04 | Manual authentication testing | Passed | Five authentication scenarios covering invalid login, token refresh, logout, token removal, and post-logout navigation were tested successfully. |
| QA-05 | Frontend automated tests | Not confirmed | A separate frontend automated-test suite was not confirmed in the reviewed version. |
| QA-06 | Backend security and role-permission review | Performed | A security and permission review covering 17 backend modules was completed. Deployment-specific security settings still require review for the target server. |
| QA-07 | Database migration checks | Passed | Model changes and unapplied migrations were checked without errors. |
| QA-08 | Deployment security configuration | Requires completion | `python manage.py check --deploy` reported five warnings related to production settings. |
| QA-09 | Comprehensive manual end-to-end testing | In progress | Comprehensive manual reviews of ten modules remain to be completed and documented. Some practical test evidence already exists for purchasing, authentication, and parts of the guest QR workflow. |

### Backend Automated Test Execution Details

Command:

```powershell
python manage.py test
```

Result:

- Number of tests: 983
- Execution time: 1710.811 seconds
- Final result: `OK`
- The test database was successfully destroyed after execution.

This result refers to the backend automated test suite only. It must not be presented as the total number of tests for the entire project or as the number of frontend tests.

### Database Migration Check Details

The following commands were executed:

```powershell
python manage.py makemigrations --check --dry-run
```

Result:

```text
No changes detected
```

The following command was also executed:

```powershell
python manage.py migrate --check
```

It completed without reporting errors or unapplied migrations.

These results indicate that, at the time of validation, no model changes requiring a new migration were detected and no unapplied migrations were reported.

### Frontend Production Build Details

Command:

```powershell
npm run build
```

Results:

- Project compilation completed successfully.
- TypeScript checks passed.
- Page data collection completed successfully.
- All 23 application routes were generated.
- Static page generation completed successfully.
- Dynamic routes such as `/guest/room/[roomId]` and `/rooms/[id]` were recognized.

A successful build confirms that the frontend can be compiled for production. It does not independently verify the correct behavior of every page or user workflow.

### Interpretation of Testing Results

Successful automated tests indicate that the covered scenarios passed at the time of execution. However, they do not guarantee that every possible defect has been identified or that the system has been fully validated for production use.

Manual authentication tests cover only the specific scenarios listed in Section 7.3.1 and should not be interpreted as confirmation that every system workflow has been tested.

Similarly, a successful frontend build does not replace manual browser testing or end-to-end verification.

## 7.3. Issues and Remaining Work

Items in this section are divided into three categories.

### 7.3.1. Resolved Defects and Verified Authentication Scenarios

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

These results indicate that the authentication and post-logout navigation flows behaved as expected in the tested scenarios.

### 7.3.2. Implemented Features with Partial or Additional Test Evidence Required

| ID | Feature | Current Evidence | Remaining Action |
|---|---|---|---|
| QA-GAP-01 | Guest QR Code workflow | QR access, guest request submission, request status changes, and review submission have been partially tested. | Complete the end-to-end scenarios, including active, inactive, and invalid QR tokens, and document the results. |
| QA-GAP-02 | Purchasing Active and History grouping | Practical purchasing scenarios have been tested, including status transitions and role-based operations. | Complete the comprehensive manual review and organize the supporting evidence. |
| QA-GAP-03 | Role-based access control | Backend security and permissions review covering 17 modules has been completed. | Complete the remaining manual role-based checks and document frontend behavior for different roles. |

#### Guest QR Code Workflow

The guest QR Code workflow has been implemented in the current project version. Guests do not need a staff account or access to the internal staff dashboard to use this functionality.

The implemented functionality includes:

- Generating a room-specific QR Code.
- Generating and validating a signed token associated with the room.
- Allowing guests to submit room-service requests.
- Allowing guests to submit reviews through the guest interface.
- Providing a tracking code for submitted requests.

Some practical scenarios have already been checked. A QR Code was used to open a guest room page, a guest request was submitted and progressed through `PENDING`, `IN_PROGRESS`, and `COMPLETED`, and a review was submitted. A duplicate review attempt also produced a response.

However, the complete end-to-end review has not yet been finalized. In particular, active, inactive, and invalid QR scenarios must be checked systematically, and the results must be recorded.

Therefore, this functionality is classified as implemented with partial manual test evidence, rather than unimplemented or fully verified.

#### Purchasing Status Grouping

The purchasing interface groups requests according to their status:

| Section | Request Status |
|---|---|
| Active | `PENDING` and `APPROVED` |
| History | `COMPLETED` and `REJECTED` |

Moving a request to the History section does not mean deleting its database record. Request information remains available for historical review and tracking.

Practical purchasing scenarios have already been performed. These included:

- Checking purchasing visibility for the Inventory role.
- Creating and editing pending requests using the Inventory role.
- Verifying manager approval, rejection, and completion operations.
- Moving a request through `PENDING`, `APPROVED`, and `COMPLETED`.
- Testing a rejected request.
- Checking the Active and History grouping.

For example, a Tissue Box request was moved from pending to approved and then completed. Water Bottle requests were also used to test rejection and completion scenarios.

These tests provide practical evidence that the purchasing workflow has been exercised. However, a comprehensive manual review of the module and organized documentation of all relevant evidence remain necessary.

### 7.3.3. Intentionally Deferred Features

| ID | Feature | Status | Description |
|---|---|---|---|
| DEF-01 | Reissuing employee account activation codes | Deferred | Reissuing an activation code for employees who have not yet activated their accounts is outside the current development scope. Initial account activation and activation or deactivation of employees who already have accounts are implemented. |

This item is not classified as a critical defect. It has intentionally been postponed to a later development stage.

### Employee Status Management

A manager can change an employee's active or inactive status. If the employee has an associated user account, the account status is updated at the same time as the employee profile status.

Initial account activation is performed through an activation code. However, reissuing an activation code for accounts that have not yet been activated is not implemented within the current project scope.

## 7.4. System Test Scenarios

The following scenarios are intended to evaluate the main functional areas of the system. Each scenario must be executed and its actual result recorded before it can be marked as passed.

Comprehensive manual reviews of the following ten modules remain to be completed:

1. Maintenance
2. Assets
3. Tasks
4. Inventory
5. Purchasing
6. Expenses
7. Employees
8. Reviews
9. Timeline
10. Notifications

Some scenarios in these modules may already have partial practical evidence. The remaining work is to complete the systematic review, verify expected behavior, and record actual results and supporting evidence.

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
- Verify that inventory quantities can only be changed through the appropriate stock movement operations.
- Check validation rules for inventory items and food stock records.
- Verify that success and error messages are displayed after stock operations.

### E. Purchasing and Expenses

- Create purchase requests.
- Test request approval and rejection by authorized roles.
- Test purchase request completion.
- Verify status grouping in Active and History.
- Verify that historical request records are retained.
- Record and view expense information.
- Verify the correct display of monetary values and number separators.
- Verify role-based access to purchasing and expense operations.

### F. Employees and Tasks

- Create and view employee records.
- Verify each employee's role and access level.
- Create and assign tasks.
- Start and complete tasks using authorized roles.
- Verify that employees can access tasks related to their responsibilities.
- Verify that completed task records are retained.
- Verify employee status changes and synchronization with associated user accounts.
- Verify the restriction on reissuing activation codes.

### G. Guest Requests and QR Code

- Generate a room-specific QR Code.
- Verify QR token validity.
- Reject invalid or tampered tokens.
- Verify that the token is associated with the correct room.
- Verify that previously issued QR tokens cannot be used for guest features after room deactivation.
- Submit guest service requests without requiring a staff account.
- Verify the request tracking code.
- Test request status changes and tracking behavior.
- Submit a review through the guest interface.
- Verify duplicate review restrictions and other review rules.

### H. Reviews, Timeline, and Notifications

- Submit and view guest reviews.
- Verify review access permissions.
- Verify timeline entries for relevant system events.
- Check notification creation and display.
- Verify notification read/unread behavior where applicable.
- Check that notifications are not unnecessarily duplicated.
- Verify role-based visibility of timeline entries and notifications.

### I. Assets and Maintenance Records

- Create and view asset records.
- Update asset information.
- Verify asset status changes.
- Check maintenance ticket creation for assets requiring maintenance.
- Verify asset history and related maintenance records.
- Check the behavior of asset deletion when historical records exist.

### J. Error Handling and User Interface

- Verify that API errors are displayed using understandable messages.
- Test frontend behavior when the server connection is unavailable.
- Verify authentication error handling.
- Ensure that error messages do not expose sensitive information.
- Test page behavior after Refresh.
- Verify that information is displayed correctly at different screen sizes.
- Verify that forms provide appropriate validation and operation feedback.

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

Automated test results and manual test evidence should be recorded separately. Passing automated tests must not be used as a substitute for manual end-to-end verification.

## 7.6. Remaining Checks Before Final Delivery

The latest backend automated tests, Django system check, migration checks, and frontend production build were successfully completed on 2026-11-29.

However, the following activities remain before final project delivery and defense:

1. Complete the comprehensive manual review of the ten listed modules.
2. Complete end-to-end testing of the guest QR Code workflow, including active, inactive, and invalid QR scenarios.
3. Complete the purchasing module review and organize its existing practical test evidence.
4. Complete manual role-based access checks and document the results.
5. Execute additional tests for the main system workflows and record actual results.
6. Review and complete security settings for the target deployment environment.
7. Clean up unnecessary code and review the final project structure.
8. Complete the README, technical documentation, and user guide.
9. Prepare screenshots and test evidence required for the final report and project defense.

### Deployment Security Check Status

The following command was executed:

```powershell
python manage.py check --deploy
```

It reported five warnings:

| Warning ID | Issue | Required Action |
|---|---|---|
| security.W004 | `SECURE_HSTS_SECONDS` is not configured | Configure HSTS after confirming that HTTPS is fully operational. |
| security.W008 | `SECURE_SSL_REDIRECT` is not enabled | Enforce HTTPS through Django or the reverse-proxy infrastructure. |
| security.W012 | `SESSION_COOKIE_SECURE` is not enabled | Configure session cookies to be sent only over HTTPS. |
| security.W016 | `CSRF_COOKIE_SECURE` is not enabled | Configure CSRF cookies to be sent only over HTTPS. |
| security.W018 | `DEBUG` is enabled | Set `DEBUG=False` in the production environment. |

These warnings indicate that production-specific security settings have not yet been completed. In a local development environment, enabling HTTPS-related settings without preparing the corresponding infrastructure may interrupt access to the application.

Therefore, these settings must be applied when preparing the actual deployment environment, after validating the SSL certificate and server configuration, and then checked again.

A successful `python manage.py check` in the development environment does not constitute production security approval.

## 7.7. Conclusion

During the latest technical validation performed on 2026-11-29, the backend automated test suite, containing 983 tests, ran successfully. The full test execution took 1710.811 seconds and ended with the result `OK`.

The `python manage.py check` command completed without reporting issues. Migration checks were also successful, with no unrecorded model changes or unapplied migrations reported.

The frontend production build completed successfully using `npm run build`. TypeScript checks passed, and all 23 application routes were generated.

The previous logout and browser navigation issue has been resolved, and five manual authentication scenarios have passed.

The guest QR Code workflow has been implemented and partially tested. Purchasing workflows have also been exercised through practical scenarios, including request creation, approval, rejection, completion, and status grouping. However, comprehensive manual verification and organized test evidence are still required.

The backend security and permission review covering 17 modules has been completed, but `check --deploy` reported five warnings related to production deployment settings. These items must be addressed and checked again before deploying the application to a production environment.

Comprehensive manual reviews of ten modules—Maintenance, Assets, Tasks, Inventory, Purchasing, Expenses, Employees, Reviews, Timeline, and Notifications—remain to be completed. Existing partial evidence should be retained and supplemented rather than treated as a substitute for the remaining checks.

Initial employee account activation and active/inactive status management for employees with existing accounts have been implemented. Reissuing activation codes remains deferred to a later development stage.

Therefore, the latest automated backend and frontend build validations have completed successfully. The remaining work primarily involves comprehensive manual testing and evidence collection, preparing the deployment environment, and finalizing the documentation.

**Document status:** Updated based on validation results from 2026-11-29

**Version:** 1.6

**Last updated:** 2026-11-29

**Note:** This document must be updated after each testing cycle or software correction to reflect actual results.