# 2. System Requirements

## 2.1 Introduction

This document describes the functional requirements, non-functional requirements, and business rules of the Hotel Management System.

The requirements have been prepared based on an examination of the backend structure, API endpoints, data models, access permissions, and frontend pages. The existence of a module or API does not necessarily mean that every related workflow has been fully implemented. Therefore, implemented features, partially implemented features, and features that still require development are distinguished throughout this document.

Access control must also be enforced at both the backend and frontend levels. Hiding a page or button in the frontend alone is not sufficient to protect data or operations.

## 2.2 User Roles

The system defines five main staff roles:

- **Manager (MANAGER):** Has managerial access to different system modules, according to the implemented permissions.
- **Reception (RECEPTION):** Handles reception-related operations, guest management, room information, and reservations within the permissions assigned to this role.
- **Housekeeping (HOUSEKEEPING):** Views and handles housekeeping tasks and related requests within the scope of assigned responsibilities. This role has read-only access to room information and cannot manually change room statuses.
- **Maintenance (MAINTENANCE):** Views and handles assigned maintenance tickets. This role can start and resolve permitted tickets but cannot create, edit, delete, or close tickets.
- **Inventory (INVENTORY):** Handles inventory items, stock management, food inventory, and purchasing operations within the defined permissions.

**Note:** Each role's access to different operations must be evaluated based on the actual backend permissions and frontend behavior. The presence of a menu item does not necessarily mean that all operations within that module are permitted.

### 2.2.1 Guest Access

Guests do not have independent accounts in the staff authentication system or a dedicated guest dashboard.

The backend provides public APIs for submitting guest requests and reviews. However, the dedicated guest interface and complete room-specific QR Code workflow have not yet been implemented in the frontend.

Therefore, generating a unique QR Code for each room and allowing guests to use it to submit service requests or reviews should be considered a feature requiring further development. It must not be described as a fully implemented feature in the current project version.

## 2.3 Functional Requirements

The following table summarizes the main system capabilities and their corresponding implementation areas. The actual status of each capability should also be confirmed through practical testing.

| ID | Functional Requirement | Implementation Reference |
|---|---|---|
| FR-01 | Allow staff members to log in using their username and password. | `/api/token/` and `src/auth/auth.ts` |
| FR-02 | Support refreshing access tokens. | `/api/token/refresh/` and `src/lib/api.ts` |
| FR-03 | View and manage room information and room statuses according to user permissions. | `rooms` app |
| FR-04 | Register and manage guest information. | `guests` app |
| FR-05 | Register, view, and manage reservations and related status operations. | `reservations` app |
| FR-06 | Manage housekeeping activities and their related checklists. | `housekeeping` app |
| FR-07 | Register and track maintenance tickets and permitted ticket operations. | `maintenance` app |
| FR-08 | Manage inventory items and stock movements. | `inventory` app |
| FR-09 | Manage food inventory, expiration information, and stock movements. | `food_expiry` app |
| FR-10 | Register and track guest service requests through a public API. | `guest_requests` app and public guest request API |
| FR-11 | Manage and display system notifications. | `notifications` app |
| FR-12 | Manage employee information and account activation processes. | `employees` app and `activate-account` page |
| FR-13 | Create and track general tasks according to user permissions and task assignments. | `tasks` app |
| FR-14 | Register and track purchasing requests and their statuses. | `purchasing` app |
| FR-15 | Record and categorize hotel expenses. | `expenses` app |
| FR-16 | Receive guest reviews through a public API and manage reviews in the staff interface. | `reviews` app and public review submission API |
| FR-17 | Record and display hotel timeline events. | `hotel_timeline` app and Timeline page |
| FR-18 | Manage hotel assets and their related information. | `assets` app |
| FR-19 | Display summary information and operational indicators through dashboards. | `config/dashboard.py` and frontend dashboard pages |
| FR-20 | Enforce access restrictions according to user roles and, where applicable, task or ticket assignments. | `users/permissions.py` and ViewSet permissions |

**Outside the currently implemented scope:** The complete guest-facing room-specific QR Code workflow, including linking each QR Code to a room and providing a guest interface for submitting requests and reviews, has not yet been completed. The existence of public request and review APIs does not mean that this entire workflow is implemented.

### 2.3.1 Reservation Requirements

The system must support the main reservation management operations according to the statuses defined in the backend.

The reservation statuses are:

- `PENDING`
- `CONFIRMED`
- `CHECKED_IN`
- `CHECKED_OUT`
- `CANCELLED`

The main requirements of this module include:

- Registering reservations with valid check-in and check-out dates.
- Checking room capacity against the number of guests.
- Preventing overlapping reservations for the same room.
- Checking room status before accepting a reservation.
- Confirming reservations and performing check-in and check-out operations according to the permitted status transitions.
- Cancelling eligible reservations without deleting their records.

In the backend implementation, reservations for rooms with `CLEANING` or `MAINTENANCE` status are restricted during reservation validation. Reservations with `PENDING`, `CONFIRMED`, and `CHECKED_IN` statuses are considered when checking for time conflicts.

### 2.3.2 Housekeeping and Maintenance Requirements

**Housekeeping:**

- Housekeeping staff must be able to view and track tasks related to their responsibilities.
- Starting a housekeeping task and assigning it to an employee are supported according to the implemented logic.
- Completing a housekeeping task must satisfy the checklist requirements.
- Housekeeping staff have read-only access to room information.
- Manually changing room statuses through normal room management operations is not permitted for the housekeeping role.

**Maintenance:**

- Maintenance staff must be able to view tickets assigned to them.
- Starting a ticket and changing its status to `IN_PROGRESS` are permitted within this role's access rights.
- Resolving a ticket and changing its status to `RESOLVED` are permitted within this role's access rights.
- Creating, editing, deleting, and closing maintenance tickets are not permitted for maintenance staff.
- Full ticket management and administrative ticket operations are reserved for the manager.

Access restrictions for tasks and maintenance tickets must also be enforced by the backend and must not depend only on frontend menus and pages.

### 2.3.3 Guest Request and Review Requirements

The backend provides public APIs related to guest service requests and review submissions.

- The public guest request API allows guests to submit service requests associated with a room.
- The backend provides an endpoint for tracking a submitted request using its tracking code.
- A public API for submitting guest reviews is also available.
- The frontend includes a reviews section for managing reviews in the staff interface.

However, the following features still require development or completion:

- Generating a unique QR Code for each room.
- Providing a guest-facing interface accessible by scanning the QR Code.
- Reliably linking each QR Code to its corresponding room.
- Completing the guest request and review submission workflow through the guest interface.
- Reviewing the security validation and access restrictions of the public workflow.

Therefore, the existing public APIs must not be considered equivalent to a complete, guest-ready QR Code workflow.

### 2.3.4 User Interface and Access Requirements

- The user interface must display features appropriate to the authenticated user's role.
- Unauthorized pages and operations must be restricted for the relevant roles.
- Sensitive operations must be protected by backend permissions in addition to frontend controls.
- Error messages and operation results must be displayed in an understandable way.
- When an access token expires or becomes invalid, users must not be able to access protected information.

## 2.4 Non-Functional Requirements

The following items are proposed criteria for evaluating system quality. Unless the corresponding checks and tests have been completed, they should not be presented as fully verified characteristics of the project.

| ID | Non-Functional Requirement | Evaluation Criteria |
|---|---|---|
| NFR-01 | Security and access control | Private APIs and sensitive operations must require appropriate authentication and authorization. |
| NFR-02 | Data confidentiality | Passwords, secret keys, sensitive guest information, and private configuration data must not be unintentionally exposed. |
| NFR-03 | Maintainability | Module structure, naming conventions, and documentation should be clear and consistent. |
| NFR-04 | Usability | Error messages should be understandable, and users should receive feedback about important operations. |
| NFR-05 | Data integrity | Room capacity, reservation conflicts, and room status restrictions must be validated on the server side. |
| NFR-06 | Testability | Core workflows and role permissions must be evaluated through automated or manual tests. |
| NFR-07 | Configurability | Runtime settings and sensitive information should be separated from application source code as much as possible. |
| NFR-08 | Error handling | API errors must be handled in a controlled manner, without exposing sensitive technical information in the user interface. |

## 2.5 Business Rules

The following business rules are based on the logic identified in the backend:

- **BR-01 — Reservation Date Range:** The check-out date must be later than the check-in date.
- **BR-02 — Room Capacity:** The number of guests in a reservation must not exceed the room's defined capacity.
- **BR-03 — Reservation Conflicts:** Reservations for the same room must be checked for overlapping dates. Cancelled reservations are excluded from active reservation conflict checks.
- **BR-04 — Room Status:** A room with `CLEANING` or `MAINTENANCE` status cannot be accepted during new reservation validation.
- **BR-05 — Guest Check-in:** Check-in is permitted only for reservations with `CONFIRMED` status.
- **BR-06 — Guest Check-out:** Check-out is permitted only for reservations with `CHECKED_IN` status. After check-out, the reservation status changes to `CHECKED_OUT` and the room status changes to `CLEANING`. A related housekeeping task is also created or retrieved.
- **BR-07 — Food Inventory:** Food inventory records must support expiration information and stock movement tracking.
- **BR-08 — Operation Permissions:** Each user may perform only the operations permitted by their role and access level.
- **BR-09 — Task Assignment:** Employee access to tasks and maintenance tickets must be restricted according to their roles and assignments.
- **BR-10 — Reservation Record Retention:** Direct deletion of reservations through the API is not permitted. Eligible active reservations must be cancelled through the cancellation workflow.

## 2.6 Security and Data Maintenance Requirements

The following items must be reviewed before the final project handover:

- Enforcing authentication and authorization on the backend.
- Preventing the exposure of confidential information in API responses and error messages.
- Reviewing the storage of secret keys and environment variables.
- Reviewing system behavior when tokens expire or become invalid.
- Reviewing role access to information and operations across different modules.
- Reviewing access restrictions based on task and maintenance ticket assignments.
- Reviewing data retention, deletion, and archiving policies for important records such as reservations, tickets, and tasks.
- Reviewing the security of public guest request and review APIs.
- Designing and reviewing a secure mechanism for room-specific QR Codes before releasing the guest-facing workflow.

## 2.7 Items Requiring Final Verification

The following items must be reviewed and their results recorded before finalizing the academic project report:

1. Actual behavior of the five user roles in the backend and frontend.
2. Correctness of housekeeping and maintenance staff access restrictions.
3. Correctness of the reservation workflow, including confirmation, check-in, check-out, and cancellation.
4. Prevention of overlapping reservations and reservations for rooms with restricted statuses.
5. Correctness of stock movements and notifications related to low inventory or food expiration.
6. Permissions for purchasing, maintenance, housekeeping, and employee management operations.
7. Authentication behavior, logout functionality, and token-related error handling.
8. Security of public guest request and review APIs.
9. Design and implementation of the complete room-specific QR Code workflow.
10. Results of security, functional, and data integrity testing.

Until the relevant checks have been completed and documented, the report must not claim that all tests have passed or that the system's security has been fully verified.

## 2.8 Summary

The Hotel Management System brings together a set of features related to room management, guests, reservations, housekeeping, maintenance, inventory, food inventory, purchasing, employees, tasks, expenses, reviews, and notifications within a web-based application.

The system supports five main staff roles and applies access restrictions at both the backend and frontend levels. Public APIs for guest requests and review submissions are also available in the backend. However, the complete room-specific QR Code workflow and guest-facing interface still require further development.

This document provides a basis for designing acceptance tests, reviewing access permissions, and completing the technical documentation of the project.

---

**Document Version:** 1.1

**Document Type:** System Requirements

**Project:** Hotel Management System