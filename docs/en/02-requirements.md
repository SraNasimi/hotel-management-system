# 02 - System Requirements

**Project Name:** Hotel Management System
**Project Type:** Bachelor's Degree Project
**Document Version:** 1.4
**Last Updated:** 2026-11-15

---

## 2.1. Introduction

This document defines the functional and non-functional requirements of the Hotel Management System.

The system is designed to digitize and integrate the hotel's main operational processes. It provides features for managing hotel information, rooms, guests, reservations, guest requests, housekeeping, maintenance, inventory, purchasing, expenses, employees, tasks, and reviews.

The system supports different staff roles, and each role has access according to its assigned responsibilities. In addition, guests can use a room-specific QR Code to access selected guest-facing features, including submitting service requests and reviews, without requiring a separate staff account or dedicated guest panel.

## 2.2. System Users and Roles

The system supports five main staff roles:

| Role | Description |
|---|---|
| MANAGER | Hotel manager with administrative access and oversight of different system modules |
| RECEPTION | Reception staff responsible for guest-related operations, rooms, reservations, and permitted related features |
| HOUSEKEEPING | Housekeeping staff responsible for room-cleaning duties |
| MAINTENANCE | Maintenance staff responsible for assigned maintenance tickets |
| INVENTORY | Inventory staff responsible for inventory-related operations |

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
- **FR-09:** The system shall display room operational statuses according to hotel operations. These statuses include AVAILABLE, OCCUPIED, CLEANING, and MAINTENANCE, and are updated by the system's operational logic.
- **FR-10:** The system shall control room availability for new reservations based on housekeeping operations, maintenance operations, and reservation statuses. A room's active or inactive state is separate from its operational status.
- **FR-11:** The system shall support managing reservation information.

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
- **FR-28:** Maintenance staff shall be able to start assigned tickets and change their status to RESOLVED after performing the required work. Final closure with the CLOSED status shall be performed by the Manager.
- **FR-29:** The system shall coordinate room operational status with relevant housekeeping and maintenance operations.

### 2.3.6. Inventory and Purchasing

- **FR-30:** The system shall support managing inventory items and stock information.
- **FR-31:** The system shall support recording and tracking purchasing operations.
- **FR-32:** The system shall categorize purchase orders according to their statuses.
- **FR-33:** Purchase orders with PENDING and APPROVED statuses shall appear in the Active section.
- **FR-34:** Purchase orders with COMPLETED and REJECTED statuses shall appear in the History section.
- **FR-35:** Moving a purchase order to the History section shall not delete its database record.
- **FR-36:** The system shall support notifications about low inventory levels.
- **FR-37:** The system shall identify items approaching their expiration dates and generate notifications for them. In the current implementation, items with expiration dates from today through the next three days are eligible for these notifications. Expired items can also be identified, but this does not mean that expiration notifications are generated for them.

### 2.3.7. Employees, Tasks, and Expenses

- **FR-38:** The system shall support managing employee information.
- **FR-39:** The system shall support creating and tracking tasks related to defined workflows.
- **FR-40:** The system shall support recording and managing hotel expenses.
- **FR-41:** Access to tasks and expenses shall be controlled according to user roles and permissions.
- **FR-42:** The system shall support employee deactivation while preserving employee records. Initial employee activation has been implemented; the activation-code reissue workflow for reactivation is not completed within the current scope.

### 2.3.8. Notifications and Dashboard

- **FR-43:** The system shall display notifications related to important events.
- **FR-44:** The dashboard shall display information and indicators relevant to the user's role.
- **FR-45:** The system shall provide access to urgent alerts and items relevant to each user's responsibilities.

### 2.3.9. History and Records

- **FR-46:** The system shall support viewing historical records and information in relevant modules.
- **FR-47:** History sections and filters shall be used to display and categorize information and shall not automatically delete database records.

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

## 2.5. Business Rules

The following business rules are considered in the system's design and operation:

1. Each staff user can access only the features permitted for their role.
2. A guest QR Code is associated with a specific room, and guest access is validated through a signed token.
3. Guests do not need a staff account to submit service requests or reviews through the QR interface.
4. Submission of a new guest request requires a valid QR Code, an active room, and exactly one active stay.
5. A tracking code is provided after a guest request is submitted. Public tracking remains available while the associated stay is active.
6. A room's operational status is separate from its active or inactive state and is updated by the system's operational logic.
7. A room is not available for a new reservation during relevant active housekeeping or maintenance operations, according to the room-status rules.
8. Review submission is permitted only during an active stay, with the reservation in CHECKED_IN status and the submission date within the stay dates.
9. Each reservation can have only one review.
10. PENDING and APPROVED purchase orders appear in Active, while COMPLETED and REJECTED orders appear in History.
11. Displaying records in History does not mean that their database records have been deleted.
12. Low inventory levels and approaching expiration dates may generate notifications. In the current implementation, expiration notifications apply to items with expiration dates no more than three days away.
13. Maintenance staff can only perform permitted operations on tickets assigned to them. They can move tickets to RESOLVED, while final closure with the CLOSED status is restricted to the Manager.
14. Housekeeping staff follow their cleaning duties through the Housekeeping section and do not have independent management-level access to Tasks.
15. Important operational records shall be preserved, and deleting information shall not unnecessarily remove its related history.

## 2.6. System Constraints and Assumptions

- The system is implemented using a separate Backend and Frontend architecture.
- The Backend is based on Django and Django REST Framework.
- The Frontend is developed using Next.js, React, and TypeScript.
- PostgreSQL is the primary project database.
- Staff authentication is based on JWT.
- Guest access to selected features is provided through room-specific QR Codes.
- Access to system features depends on user roles and permissions.
- Final deployment security settings must be reviewed according to the actual domain, HTTPS configuration, server, and infrastructure.
- Successful operation in a development environment alone does not mean that the system is ready for public production deployment.
- Expiration-notification checks can be executed through the `check_food_expiry` management command. Automatic scheduled execution requires a scheduling mechanism to be configured in the deployment environment.

## 2.7. Implementation Status and Remaining Work

At the time of this document update, the main system features have been implemented. The latest validation results and the status of remaining activities are summarized below:

| Item | Status |
|---|---|
| Authentication and role-based access control | Implemented |
| Room, guest, and reservation management | Implemented |
| Guest workflow through room-specific QR Codes | Implemented |
| Guest request submission and tracking codes | Implemented |
| Guest review submission and management | Implemented |
| Housekeeping and maintenance modules | Implemented |
| Inventory and purchasing workflows | Implemented |
| Purchasing Active and History sections | Implemented |
| Notifications and role-based dashboards | Implemented |
| Backend automated tests | 949 tests passed; execution time: 1355.209 seconds |
| Django system check (`python manage.py check`) | Passed; no issues identified |
| Migration consistency check (`makemigrations --check --dry-run`) | Passed; no changes detected |
| Unapplied migration check (`migrate --check`) | Passed; no errors reported |
| Frontend production build (`npm run build`) | Passed; TypeScript validation passed and 23 routes were generated |
| Backend security and permission review across 17 modules | Completed |
| Manual authentication scenarios | Main scenarios reviewed and passed |
| End-to-end testing of the guest QR workflow | Manual testing and evidence collection pending |
| Complete manual testing of purchasing workflows | Manual testing and evidence collection pending |
| Role-based manual testing evidence | Additional evidence collection pending |
| Production deployment security check (`check --deploy`) | Five production configuration warnings remain; see Section 2.7.1 |

### 2.7.1. Deferred Items and Deployment Considerations

- The activation-code reissue workflow for employees who have not yet activated their accounts has been deferred. Initial employee activation and activation/deactivation of employees with linked user accounts are implemented.
- Final production deployment configuration remains outstanding. The latest Django deployment check reported five warnings:
  - `security.W004`: `SECURE_HSTS_SECONDS` is not configured.
  - `security.W008`: `SECURE_SSL_REDIRECT` is not enabled.
  - `security.W012`: `SESSION_COOKIE_SECURE` is not enabled.
  - `security.W016`: `CSRF_COOKIE_SECURE` is not enabled.
  - `security.W018`: `DEBUG` is enabled.
- These settings must be configured according to the target infrastructure. HTTPS and proxy configuration should be verified before enabling the related production security settings.
- Manual end-to-end testing and collection of evidence for the guest QR workflow, purchasing workflows, and role-based access remain outstanding.
- Expiration checks can be executed through the `check_food_expiry` management command. Automatic scheduled execution requires a scheduling mechanism to be configured in the deployment environment.

## 2.8. Conclusion

This document defines the functional and non-functional requirements of the Hotel Management System. The system is designed to manage the hotel's main operational processes and support different staff roles.

Guest access through room-specific QR Codes, service request submission, and guest review submission under the defined conditions have been implemented in the current version. However, end-to-end testing and documentation of the corresponding test evidence remain among the project's outstanding activities.

These requirements provide the basis for the system's architecture, development, testing, and final evaluation.