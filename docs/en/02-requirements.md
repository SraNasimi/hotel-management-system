# 02 - System Requirements

**Project Name:** Hotel Management System
**Project Type:** Bachelor's Degree Project
**Document Version:** 1.5
**Last Updated:** 2026-12-04

---

## 2.1. Introduction

This document defines the functional and non-functional requirements of the Hotel Management System.

The system is designed to digitize and integrate the hotel's main operational processes. It provides features for managing hotel information, rooms, guests, reservations, guest requests, housekeeping, maintenance, inventory, purchasing, expenses, employees, tasks, and reviews.

The system supports different staff roles, and each role has access according to its assigned responsibilities. In addition, guests can use a room-specific QR Code to access selected guest-facing features, including submitting service requests and reviews, without requiring a separate staff account or dedicated guest panel.

The system provides a bilingual user interface in Persian and English. The interface direction adjusts to the selected language, and date and number presentation follows the application's localization mechanisms.

This document describes the system requirements, implemented capabilities, and their validation status as of the latest update. The presence of a requirement in this document does not, by itself, mean that every related scenario has passed comprehensive manual testing.

## 2.2. System Users and Roles

The system supports five main staff roles:

| Role         | Description                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------- |
| MANAGER      | Hotel manager with administrative access and oversight of different system modules                            |
| RECEPTION    | Reception staff responsible for guest-related operations, rooms, reservations, and permitted related features |
| HOUSEKEEPING | Housekeeping staff responsible for room-cleaning duties                                                       |
| MAINTENANCE  | Maintenance staff responsible for assigned maintenance tickets                                                |
| INVENTORY    | Inventory staff responsible for inventory-related operations                                                  |

### 2.2.1. Manager

The Manager is responsible for overseeing overall hotel operations and managing different system modules. Manager permissions include administrative operations related to system modules, employee management, reports, notifications, and management dashboard indicators.

### 2.2.2. Reception

Reception staff handle operations related to guests, rooms, and reservations. Depending on their assigned permissions, they can view or manage relevant information.

Reception may also access tasks created through the review-related workflow when required. This access is limited to permitted tasks and does not include independent task management or completion.

### 2.2.3. Housekeeping

Housekeeping staff are responsible for room-cleaning operations and related duties.

Their access is limited to housekeeping responsibilities. They view and handle their duties through the Housekeeping section and do not have an independent management-level Tasks menu.

Access to room information does not imply permission to manually change the operational status of a room.

### 2.2.4. Maintenance

Maintenance staff are responsible for handling maintenance tickets assigned to them.

They can start an assigned ticket by changing its status from `OPEN` to `IN_PROGRESS` and, after completing the required work, change its status to `RESOLVED`.

Final closure of a ticket by changing its status to `CLOSED` is restricted to the Manager. Maintenance staff are not permitted to independently create, delete, edit, or finally close tickets.

### 2.2.5. Inventory

Inventory staff are responsible for inventory-related operations and information. Their access is controlled according to the permissions defined for the Inventory module.

### 2.2.6. Guest

Guests do not have staff accounts in the system. They can access the guest-facing interface by scanning the QR Code assigned to their room.

Through this workflow, guests can submit service requests and, under the defined conditions, submit reviews. A tracking code is provided after a request is submitted so that the guest can follow up on it.

Each room has its own QR Code, which is associated with that room through a signed-token mechanism. Guest access to public room information and guest-facing features also depends on the room being active and the applicable stay conditions being satisfied.

Guests do not need a staff account or access to the internal staff dashboard.

## 2.3. Functional Requirements

Functional requirements describe the features and operations that the system must provide.

### 2.3.1. Authentication and User Management

- **FR-01:** The system shall allow staff users to log in using valid authentication credentials.
- **FR-02:** The system shall control user access according to assigned roles.
- **FR-03:** Unauthorized users shall not be able to access features outside their permission scope.
- **FR-04:** The system shall provide a secure logout process.
- **FR-05:** The system shall use access and refresh tokens to manage authenticated sessions.
- **FR-06:** The system shall support employee information management according to user permissions.

### 2.3.2. Room and Guest Management

- **FR-07:** The system shall support creating, viewing, and managing room information.
- **FR-08:** The system shall support recording and managing guest information.
- **FR-09:** The system shall display room operational statuses according to hotel operations. These statuses include `AVAILABLE`, `OCCUPIED`, `CLEANING`, and `MAINTENANCE`, and are updated by the system's operational logic.
- **FR-10:** The system shall control room availability for new reservations based on housekeeping operations, maintenance operations, and reservation statuses. A room's active or inactive state is separate from its operational status.
- **FR-11:** The system shall support managing reservation information.
- **FR-48:** The system shall provide a room availability calendar for viewing room availability information and relevant room-related time periods.
- **FR-49:** The system shall support activating and deactivating rooms according to defined permissions. A room's active or inactive state shall remain separate from its operational status.

### 2.3.3. Guest Requests Through QR Codes

- **FR-12:** The system shall provide a room-specific QR Code associated with the corresponding room.
- **FR-13:** The system shall validate guest access using a signed-token mechanism.
- **FR-14:** Guests shall be able to submit service requests through the guest-facing interface without creating a staff account.
- **FR-15:** The system shall provide a tracking code after a guest request is submitted.
- **FR-16:** The system shall make submitted guest requests available to authorized staff for viewing and management.
- **FR-17:** The room associated with a guest request shall be determined through validation of the room-specific QR access and shall not rely solely on guest-editable input.
- **FR-18:** Submission of a new guest request shall require a valid QR Code, an active room, and exactly one active stay associated with that room.
- **FR-19:** The system shall allow guests to track submitted requests using their tracking codes. Public tracking access depends on the associated stay remaining active.

### 2.3.4. Guest Reviews

- **FR-20:** The system shall allow guests to submit reviews through the guest-facing QR workflow.
- **FR-21:** The system shall allow authorized staff to view and manage submitted reviews.
- **FR-22:** The system shall support creating a related task from a review when the defined workflow requires it.
- **FR-23:** Review submission shall require a valid QR Code, an active room, and exactly one active stay. The stay must have the `CHECKED_IN` status, and the review must be submitted within the stay dates.
- **FR-24:** Each reservation shall be allowed to have only one review. Review ratings shall be within the range of 1 to 5.

### 2.3.5. Housekeeping and Maintenance

- **FR-25:** The system shall support managing room-cleaning tasks.
- **FR-26:** Housekeeping staff shall be able to view and follow up on duties related to their responsibilities.
- **FR-27:** The system shall support recording and tracking maintenance requests and tickets.
- **FR-28:** Maintenance staff shall be able to start assigned tickets and change their status to `RESOLVED` after performing the required work. Final closure with the `CLOSED` status shall be performed by the Manager.
- **FR-29:** The system shall coordinate room operational status with relevant housekeeping and maintenance operations.
- **FR-50:** The system shall support defining and managing scheduled preventive maintenance periods for rooms.
- **FR-51:** The system shall take scheduled maintenance periods into account when evaluating room availability.

### 2.3.6. Inventory and Purchasing

- **FR-30:** The system shall support managing inventory items and stock information.
- **FR-31:** The system shall support recording and tracking purchasing operations.
- **FR-32:** The system shall categorize purchase orders according to their statuses.
- **FR-33:** Purchase orders with `PENDING` and `APPROVED` statuses shall appear in the Active section.
- **FR-34:** Purchase orders with `COMPLETED` and `REJECTED` statuses shall appear in the History section.
- **FR-35:** Moving a purchase order to the History section shall not delete its database record.
- **FR-36:** The system shall support notifications about low inventory levels.
- **FR-37:** The system shall identify items approaching their expiration dates and generate notifications for them. In the current implementation, items with expiration dates from today through the next three days are eligible for these notifications. Expired items can also be identified, but this does not mean that expiration notifications are generated for them.

### 2.3.7. Employees, Tasks, and Expenses

- **FR-38:** The system shall support managing employee information.
- **FR-39:** The system shall support creating and tracking tasks related to defined workflows.
- **FR-40:** The system shall support recording and managing hotel expenses.
- **FR-41:** Access to tasks and expenses shall be controlled according to user roles and permissions.
- **FR-42:** The system shall support employee deactivation while preserving employee records. Initial employee activation has been implemented; the activation-code reissue workflow for reactivation is not completed within the current scope.
- **FR-52:** The system shall validate the format of employee and guest phone numbers. A phone number must contain exactly 11 digits.
- **FR-53:** The system shall validate the format of employee and guest national identification numbers. A national identification number is optional, but when provided, it must contain exactly 10 digits.

### 2.3.8. Notifications and Dashboard

- **FR-43:** The system shall display notifications related to important events.
- **FR-44:** The dashboard shall display information and indicators relevant to the user's role.
- **FR-45:** The system shall provide access to urgent alerts and items relevant to each user's responsibilities.

### 2.3.9. History and Records

- **FR-46:** The system shall support viewing historical records and information in relevant modules.
- **FR-47:** History sections and filters shall be used to display and categorize information and shall not automatically delete database records.

### 2.3.10. Bilingual Interface and Localization

- **FR-54:** The system shall provide a user interface in Persian and English.
- **FR-55:** The interface direction shall adjust to the selected language, supporting right-to-left (RTL) layout for Persian and left-to-right (LTR) layout for English.
- **FR-56:** Date and number presentation shall support localization according to the selected interface language.

## 2.4. Non-Functional Requirements

### 2.4.1. Security

- **NFR-01:** Access to APIs and internal system features shall be controlled through authentication and user permissions.
- **NFR-02:** Sensitive information, such as passwords and security keys, shall not be stored in the source repository or exposed in public files.
- **NFR-03:** Authentication tokens shall be managed using appropriate security mechanisms.
- **NFR-04:** The system shall support refresh-token invalidation during logout and password-change operations.
- **NFR-05:** Guest access through QR Codes shall be securely restricted to the associated room.
- **NFR-06:** User inputs shall be validated on the server side.
- **NFR-07:** Administrative information and operations shall only be available to authorized roles.

### 2.4.2. Reliability and Data Integrity

- **NFR-08:** The system shall prevent data entries that violate defined business rules.
- **NFR-09:** Important operations shall be recorded with the correct status in the database.
- **NFR-10:** Changes to record statuses shall not unnecessarily remove historical records.

### 2.4.3. Performance

- **NFR-11:** Pages and APIs shall provide acceptable response times under normal usage conditions.
- **NFR-12:** The system architecture shall support managing data across different modules without unnecessary dependencies.

### 2.4.4. Maintainability and Extensibility

- **NFR-13:** Backend and Frontend code shall follow a structured and maintainable organization.
- **NFR-14:** The system shall support separation of responsibilities across its modules.
- **NFR-15:** Runtime configuration shall be managed through environment variables.
- **NFR-16:** Project documentation shall reflect the actual implemented structure and features.

### 2.4.5. Compatibility and Usability

- **NFR-17:** The user interface shall be understandable for staff members with different roles.
- **NFR-18:** Error messages shall be clear and understandable whenever possible.
- **NFR-19:** The user interface shall be usable in supported web browsers.
- **NFR-20:** The user interface shall maintain appropriate layout direction and text alignment in both Persian and English.

## 2.5. Business Rules

The following business rules are considered in the system's design and operation:

1. Each staff user can access only the features permitted for their role.
2. A guest QR Code is associated with a specific room, and guest access is validated through a signed token.
3. Guests do not need a staff account to submit service requests or reviews through the QR interface.
4. Submission of a new guest request requires a valid QR Code, an active room, and exactly one active stay.
5. A tracking code is provided after a guest request is submitted. Public tracking remains available while the associated stay is active.
6. A room's operational status is separate from its active or inactive state and is updated by the system's operational logic.
7. A room is not available for a new reservation during relevant active housekeeping or maintenance operations, according to the room-status rules.
8. Review submission is permitted only during an active stay, with the reservation in `CHECKED_IN` status and the submission date within the stay dates.
9. Each reservation can have only one review.
10. `PENDING` and `APPROVED` purchase orders appear in Active, while `COMPLETED` and `REJECTED` orders appear in History.
11. Displaying records in History does not mean that their database records have been deleted.
12. Low inventory levels and approaching expiration dates may generate notifications. In the current implementation, expiration notifications apply to items with expiration dates no more than three days away.
13. Maintenance staff can only perform permitted operations on tickets assigned to them. They can move tickets to `RESOLVED`, while final closure with the `CLOSED` status is restricted to the Manager.
14. Housekeeping staff follow their cleaning duties through the Housekeeping section and do not have independent management-level access to Tasks.
15. Important operational records shall be preserved, and deleting information shall not unnecessarily remove its related history.
16. The check-in date must match the arrival date recorded in the reservation. Check-in is not permitted before or after the reservation's arrival date.
17. Employee and guest phone numbers must contain exactly 11 digits.
18. Employee and guest national identification numbers are optional; when provided, they must contain exactly 10 digits.
19. Scheduled preventive maintenance periods shall be considered when planning and evaluating room availability.
20. The selected interface language shall determine the appropriate layout direction and localized presentation for Persian or English.

## 2.6. System Constraints and Assumptions

- The system is implemented using a separate Backend and Frontend architecture.
- The Backend is based on Django and Django REST Framework.
- The Frontend is developed using Next.js, React, and TypeScript.
- PostgreSQL is the primary project database.
- Staff authentication is based on JWT.
- Guest access to selected features is provided through room-specific QR Codes.
- Access to system features depends on user roles and permissions.
- The user interface supports Persian and English.
- Final deployment security settings must be reviewed according to the actual domain, HTTPS configuration, server, and infrastructure.
- Successful operation in a development environment alone does not mean that the system is ready for public production deployment.
- Expiration-notification checks can be executed through the `check_food_expiry` management command. Automatic scheduled execution requires a scheduling mechanism to be configured in the deployment environment.
- The implementation and validation status of each feature must be evaluated using actual code review, automated test results, and manual test evidence.

## 2.7. Implementation Status and Validation Results

The main system features have been implemented. The latest automated validation and build checks have been completed successfully in the development environment. However, automated test results do not replace comprehensive manual end-to-end testing.

| Item                                                             | Status                                                                                    |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Authentication and role-based access control                     | Implemented; main authentication scenarios have also been manually reviewed               |
| Room, guest, and reservation management                          | Implemented                                                                               |
| Persian and English user interface                               | Implemented; interface direction and localization mechanisms are included                 |
| Room availability calendar                                       | Implemented; completion of manual scenario review remains to be recorded                  |
| Preventive maintenance and scheduled maintenance periods         | Implemented; completion of manual scenario review remains to be recorded                  |
| Phone number and national ID validation                          | Implemented; 11-digit phone numbers and optional 10-digit national identification numbers |
| Guest workflow through room-specific QR Codes                    | Implemented; part of the workflow has been manually reviewed                              |
| Guest request submission and tracking codes                      | Implemented; partial practical workflow evidence is available                             |
| Guest review submission and management                           | Implemented; part of the review submission process has been reviewed                      |
| Housekeeping and maintenance modules                             | Implemented                                                                               |
| Inventory and purchasing workflows                               | Implemented; practical evidence is available for part of the purchasing workflow          |
| Purchasing Active and History sections                           | Implemented; part of the order-status workflow has been manually reviewed                 |
| Notifications and role-based dashboards                          | Implemented                                                                               |
| Backend automated tests                                          | 1,033 tests passed in the latest full test run                                            |
| Django system check (`python manage.py check`)                   | Passed; no issues reported                                                                |
| Migration consistency check (`makemigrations --check --dry-run`) | Passed; no changes detected                                                               |
| Unapplied migration check (`migrate --check`)                    | Passed; no errors reported                                                                |
| Frontend production build (`npm run build`)                      | Passed; TypeScript validation passed and 23 routes were generated                         |
| Backend code and permission review across 17 modules             | Completed                                                                                 |
| Manual authentication scenarios                                  | Main scenarios reviewed and passed                                                        |
| Comprehensive manual review of deferred modules                  | Pending; see Section 2.7.2                                                                |
| Production deployment security check (`check --deploy`)          | Five production configuration warnings remain; see Section 2.7.3                          |

### 2.7.1. Technical Validation Results

The latest technical validation results in the development environment are summarized below:

- **Backend automated tests:** The latest full test run completed 1,033 tests successfully. The recorded execution time was 1186.032 seconds, and the final result was `OK`.
- **Django system check:** `python manage.py check` completed without reporting any issues.
- **Migration consistency:** `python manage.py makemigrations --check --dry-run` reported `No changes detected`.
- **Unapplied migrations:** `python manage.py migrate --check` completed without errors.
- **Validation-related migrations:** The migrations associated with phone number and national identification number validation were reviewed. Their SQL output contained no database schema or data changes.
- **Frontend production build:** `npm run build` completed successfully. Compilation and TypeScript validation passed, and all 23 application routes were generated.
- **Backend code and permissions review:** 17 backend modules were reviewed for code structure and access permissions.
- **Manual authentication checks:** The recorded failed login, successful login, token refresh, logout, and post-logout dashboard access scenarios passed.

These results demonstrate successful technical validation in the development environment. However, they do not replace manual testing of all user workflows and the recording of supporting evidence.

### 2.7.2. Deferred Manual Reviews and Remaining Work

Some manual testing has been performed across different modules. However, comprehensive scenario reviews for the following modules remain necessary before final project submission:

1. **Maintenance:** Comprehensive review of ticket workflows, permissions, and status transitions.
2. **Assets:** Comprehensive review of asset management and its relationship with maintenance workflows.
3. **Tasks:** Comprehensive review of task creation, assignment, tracking, and access restrictions.
4. **Inventory:** Comprehensive review of stock levels, stock-in and stock-out operations, form validation, and operation feedback messages.
5. **Purchasing:** Completion of manual testing for request creation, editing, approval, rejection, completion, and role permissions. Some scenarios have already been reviewed in practice.
6. **Expenses:** Comprehensive review of expense creation, editing, viewing, and access restrictions.
7. **Employees:** Comprehensive review of employee management, roles, activation, and deletion restrictions.
8. **Reviews:** Comprehensive review of submission, viewing, duplicate-submission restrictions, and review management.
9. **Timeline:** Comprehensive review of system event recording and display.
10. **Notifications:** Comprehensive review of notification creation, display, read status, and access restrictions.

Practical reviews of Inventory and Food Inventory have also identified issues that require follow-up and correction. These include some form-validation problems, category selection, operation-success feedback, and restrictions on editing or deleting food stock records with movement history. These cases should not be considered fully verified until the relevant issues have been addressed and the affected scenarios have been tested again.

The guest QR workflow also requires completion of end-to-end testing and evidence recording, including valid and invalid QR Codes, active and inactive rooms, request submission, request tracking, and review submission. Part of this workflow has already been manually reviewed.

Detailed test scenarios, evidence, and known issues are recorded in the project's testing and known gaps documentation.

### 2.7.3. Production Deployment Status

The command `python manage.py check --deploy` reported five security-related warnings associated with the current development configuration:

- `security.W004`: `SECURE_HSTS_SECONDS` is not configured.
- `security.W008`: `SECURE_SSL_REDIRECT` is not enabled.
- `security.W012`: `SESSION_COOKIE_SECURE` is not enabled.
- `security.W016`: `CSRF_COOKIE_SECURE` is not enabled.
- `security.W018`: `DEBUG=True`.

These settings must be addressed before actual production deployment, according to the target HTTPS, server, and proxy configuration. Development settings should not be changed without considering the requirements of the deployment environment.

### 2.7.4. Other Deferred Items and Features Outside the Current Scope

- The activation-code reissue workflow for employees who have not yet activated their accounts is not completed within the current scope. Initial employee activation has been implemented.
- Final deployment settings, including HTTPS, secure cookies, and HSTS, must be configured according to the target infrastructure.
- Automatic scheduled execution of expiration checks requires a scheduling mechanism to be configured in the deployment environment. The `check_food_expiry` management command is available for manual execution.
- Backend automated tests and a successful frontend build do not, by themselves, confirm that all user-interface scenarios and end-to-end workflows have passed manual testing.
- The room availability calendar and preventive maintenance features must be reviewed through relevant practical scenarios, and their test evidence must be recorded.

## 2.8. Conclusion

This document defines the functional and non-functional requirements of the Hotel Management System. The system is designed to manage the hotel's main operational processes and support different staff roles.

Guest access through room-specific QR Codes, service request submission, and guest review submission under the defined conditions have been implemented in the current version. The system also provides a bilingual Persian and English interface, a room availability calendar, preventive maintenance functionality, and validation of important guest and employee information.

Backend automated tests and technical validation checks have completed successfully. However, comprehensive manual testing of the deferred modules, completion of the remaining end-to-end evidence, and production deployment configuration are still required before final project submission.

These requirements provide the basis for the system's architecture, development, testing, and final evaluation.

---

**Document Status:** Bachelor's Degree Project Documentation — Under Final Review
**Version:** 1.5
**Last Updated:** 2026-12-04

**Note:** Before final submission, this document must be reconciled with the final source code, completed manual test evidence, and the academic institution's documentation requirements.
