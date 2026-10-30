# 2. System Requirements

## 2.1 Introduction

This document defines the functional requirements, non-functional requirements, and business rules of the Hotel Management System.

The requirements are based on the project's modules, API routes, backend views and permissions, and frontend components. The existence of a module in the source code does not, by itself, prove that every related workflow is fully implemented or verified. Final acceptance must be based on code review and runtime testing.

## 2.2 User Roles

The system defines the following user roles:

- **MANAGER:** Has administrative access to hotel operations and management functions according to the implemented permissions.
- **RECEPTION:** Handles guest-related operations, room information, reservations, and permitted reception workflows.
- **HOUSEKEEPING:** Handles assigned housekeeping tasks and related guest requests. Room information is available for viewing, but housekeeping staff cannot manually change room status.
- **MAINTENANCE:** Handles assigned maintenance tickets. Maintenance staff can view, start, and resolve their assigned tickets but cannot create, edit, delete, or close tickets.
- **INVENTORY:** Handles inventory operations, stock movements, food inventory, and purchasing-related activities within the assigned permissions.

### 2.2.1 Guest Access

Guests do not have separate user accounts or an independent system panel.

The intended guest-facing workflow uses a room-specific QR Code. Guests can scan the QR Code to submit room-related service requests and provide reviews. These features must be implemented and verified through the QR-based workflow rather than through a guest login system.

## 2.3 Functional Requirements

The following table identifies the main functional requirements and their corresponding source locations. Each requirement must be verified through implementation review and appropriate testing.

| ID | Functional Requirement | Source Evidence |
|---|---|---|
| FR-01 | Allow users to authenticate using a username and password. | `/api/token/`, `src/auth/auth.ts` |
| FR-02 | Support access-token refresh. | `/api/token/refresh/`, `src/lib/api.ts` |
| FR-03 | View and manage room records and room status according to user permissions. | `rooms` app |
| FR-04 | Create and manage guest records. | `guests` app |
| FR-05 | Record and manage reservations and their permitted status-related workflows. | `reservations` app |
| FR-06 | Manage housekeeping activities, assigned tasks, and related checklists. | `housekeeping` app |
| FR-07 | Record and track maintenance tickets, including assigned maintenance work. | `maintenance` app |
| FR-08 | Manage inventory items and stock movements. | `inventory` app |
| FR-09 | Manage food inventory, expiry information, and stock movements. | `food_expiry` app |
| FR-10 | Record and track guest requests submitted through the permitted guest-request workflow. | `guest_requests` app |
| FR-11 | Manage and display system notifications. | `notifications` app |
| FR-12 | Manage employee records and the account-activation workflow. | `employees` app |
| FR-13 | Create and track general tasks according to the applicable permissions and assignments. | `tasks` app |
| FR-14 | Record purchase requests and manage their status. | `purchasing` app |
| FR-15 | Record and categorize hotel expenses. | `expenses` app |
| FR-16 | Store guest reviews and manage related replies. | `reviews` app |
| FR-17 | Record and display timeline events. | `hotel_timeline` app |
| FR-18 | Manage hotel assets and related records. | `assets` app |
| FR-19 | Display operational summaries and indicators through dashboards. | `config/dashboard.py` and frontend dashboard pages |
| FR-20 | Restrict operations according to user roles and, where applicable, task or ticket assignments. | `users/permissions.py` and ViewSet permissions |
| FR-21 | Provide a room-specific QR Code workflow for guests to submit service requests and reviews without requiring a separate guest account. | QR-based guest workflow; related guest-request and review components |

### 2.3.1 Reservation Requirements

Reservation confirmation, guest check-in, guest check-out, and cancellation must follow the permitted reservation states and the application's business rules.

The system must also validate reservation dates, room capacity, overlapping reservations, and room availability before accepting a reservation. Exact state transitions and validation behavior must be verified against the implementation and test results.

### 2.3.2 Role-Based Access Requirements

The frontend should present each role with the functions available to that role. However, hiding a page or button is not sufficient access control. The backend must also authorize protected operations and reject unauthorized requests.

The following restrictions define the intended access scope:

- Housekeeping staff can access their assigned tasks and related housekeeping requests. Room information is view-only for them.
- Maintenance staff can access their assigned maintenance tickets and perform the permitted start and resolve operations.
- Maintenance staff cannot create, edit, delete, or close maintenance tickets.
- Task and ticket assignment restrictions must be enforced by the backend, not only by the frontend.

### 2.3.3 Guest Request and Review Requirements

Guests should be able to access the permitted room-related request and review workflows by scanning the QR Code assigned to their room.

The workflow must not depend on a separate guest account or guest dashboard. The relationship between the QR Code, room, guest request, and review must be verified during implementation and acceptance testing.

### 2.3.4 User Interface Requirements

The user interface must provide each role with the functions permitted for that role. However, hiding a page or button alone does not constitute access control; permissions for sensitive operations must also be enforced on the server side.

## 2.4 Non-Functional Requirements

The following items are proposed acceptance criteria. They must not be reported as fully satisfied until they have been verified.

| ID | Requirement | Verification Criteria |
|---|---|---|
| NFR-01 | Security and access control | Private API endpoints and sensitive operations must enforce appropriate authentication and authorization. |
| NFR-02 | Confidentiality | Passwords, secret keys, sensitive guest data, and private configuration values must not be unintentionally exposed in a public repository. |
| NFR-03 | Maintainability | Modules, naming conventions, and documentation should be clear and consistent. |
| NFR-04 | Usability | Error messages should be understandable, and important operations should provide clear feedback. |
| NFR-05 | Data integrity | Room capacity, reservation conflicts, and room availability rules must be validated on the server. |
| NFR-06 | Testability | Critical workflows and role permissions should be covered by automated and manual tests. |
| NFR-07 | Configuration | Sensitive values and environment-specific settings should be separated from application source code where appropriate. |
| NFR-08 | Error handling | API errors should be handled consistently, without exposing sensitive technical information in the user interface. |

## 2.5 Business Rules

The following rules describe the expected business behavior of the system. Each rule must be reconciled with the final implementation and test results.

- **BR-01 — Reservation Dates:** The check-out date must be later than the check-in date.
- **BR-02 — Room Capacity:** The number of guests in a reservation must not exceed the room's permitted capacity.
- **BR-03 — Reservation Conflicts:** Reservations for the same room must be checked for overlapping periods. Cancelled reservations must be excluded from active-reservation conflict checks.
- **BR-04 — Room Availability:** A room that is unavailable because of housekeeping or maintenance must not be accepted for a new reservation.
- **BR-05 — Guest Check-In:** Check-in must be allowed only for reservations in a permitted state, including confirmation before check-in where required by the implemented workflow.
- **BR-06 — Guest Check-Out:** Check-out must update the reservation and room according to the defined workflow. In the intended workflow, the room is marked for cleaning and the related housekeeping task is created or retrieved.
- **BR-07 — Food Inventory:** Food inventory records must support expiry-date information and stock-in/stock-out movements.
- **BR-08 — Authorization:** Users must only be able to perform operations permitted by their roles and applicable access restrictions.
- **BR-09 — Task Assignment:** Housekeeping and maintenance staff must only access the tasks or tickets assigned to them and perform the operations permitted for their roles.

## 2.6 Security and Data-Retention Requirements

The following areas must be reviewed before final project delivery:

- Authentication and authorization enforcement on the backend.
- Prevention of sensitive information disclosure through API responses and error messages.
- Storage and handling of secret settings and environment variables.
- Application behavior when an authentication token expires or becomes invalid.
- Role permissions for accessing other departments' records and operations.
- Enforcement of task and maintenance-ticket assignment restrictions.
- Retention, deletion, and archiving policies for important records, including reservations, maintenance tickets, and tasks.
- Protection of room-specific QR Code workflows against unauthorized access and misuse.

## 2.7 Items Requiring Final Verification

The following items must be checked before the academic report is finalized:

1. Actual role behavior in both the backend and frontend.
2. Housekeeping and maintenance assignment restrictions.
3. Reservation workflows, including check-in, check-out, cancellation, and room-status transitions.
4. Prevention of overlapping reservations and bookings for unavailable rooms.
5. Inventory movements and low-stock or food-expiry notifications.
6. Permissions for purchasing, maintenance, housekeeping, and employee management.
7. Authentication behavior, logout, and handling of authentication-related errors.
8. QR Code guest-request and review workflows.
9. Results of security, functional, and data-integrity tests.

Claims of complete test coverage or verified system security must not be made until the corresponding tests have been executed and their results documented.

## 2.8 Conclusion

The Hotel Management System brings together key hotel operations in a web-based application. Its functional scope includes room and guest management, reservations, housekeeping, maintenance, inventory, purchasing, employees, tasks, expenses, reviews, notifications, and related operational workflows.

The system also defines role-based access restrictions and an intended QR Code workflow for guest requests and reviews without requiring independent guest accounts.

This requirements document provides a basis for acceptance testing, access-control verification, and completion of the project's technical documentation.

**Document version:** 1.0  
**Document type:** System Requirements  
**Project:** Hotel Management System