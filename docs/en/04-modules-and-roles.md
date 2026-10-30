# 4. Modules and User Roles

## 4.1 Introduction

The Hotel Management System consists of several related modules, each covering part of the hotel's operational processes. The backend is organized into Django domain applications, while the frontend provides the pages and panels through which users interact with these capabilities.

The responsibilities described in this document are based on the identified application structure, models, API routes, and frontend pages. Access levels for each role must also be consistent with backend permissions and the actual application behavior.

## 4.2 Backend Modules

| Django App | Main Responsibility |
|---|---|
| `users` | User accounts, roles, maintenance skills, and information related to task assignments |
| `rooms` | Room information and room statuses |
| `guests` | Guest records |
| `reservations` | Reservations, reservation statuses, and guest check-in/check-out workflows |
| `housekeeping` | Housekeeping activities, tasks, and checklist items |
| `maintenance` | Maintenance tickets and maintenance workflows |
| `inventory` | Inventory items and stock movements |
| `food_expiry` | Food items, expiry-date information, and food stock movements |
| `guest_requests` | Recording and tracking guest requests |
| `notifications` | System and user-related notifications |
| `employees` | Employee records and account-activation workflows |
| `tasks` | General tasks, statuses, priorities, and assignment information |
| `purchasing` | Purchase requests and their status workflows |
| `expenses` | Recording and categorizing hotel expenses |
| `reviews` | Guest reviews and related staff replies |
| `hotel_timeline` | Operational timeline events |
| `assets` | Asset information and related records |

This table provides an overview of module responsibilities. It does not replace detailed documentation of each application's models, APIs, or validation rules.

## 4.3 Roles Defined in the User Model

The user model defines five main application roles:

| Technical Role | General Responsibility |
|---|---|
| `MANAGER` | Managing and supervising hotel operations within the defined permissions |
| `RECEPTION` | Performing reception, guest, and reservation activities within the permitted access scope |
| `HOUSEKEEPING` | Handling assigned housekeeping tasks and related requests |
| `MAINTENANCE` | Handling assigned maintenance tickets |
| `INVENTORY` | Managing inventory, stock movements, and purchasing activities within the permitted access scope |

The technical names above must match the actual values defined in the user model. A role's name alone does not establish permission to perform every operation in its related area.

## 4.4 Identified Frontend Pages

The main pages and areas identified in the frontend include:

- **Authentication:** Login and Activate Account
- **Dashboard and Account:** Dashboard and Profile
- **Room and Guest Management:** Rooms, Room Details, and Guests
- **Reservations:** Reservations
- **Housekeeping Operations:** Housekeeping and Guest Requests
- **Maintenance Operations:** Maintenance
- **Assets and Inventory:** Assets and Inventory
- **Purchasing and Expenses:** Purchasing and Expenses
- **Employee and Task Management:** Employees and Tasks
- **Feedback and Notifications:** Reviews and Notifications
- **Events:** Timeline

The pages and navigation options presented to each user may vary according to their role and the frontend's access-control logic.

The presence of a frontend page indicates that a user interface has been provided for that area. It does not, by itself, prove that every related backend operation is complete or authorized for every role.

## 4.5 Access Control Principles

The system's access control is based on user roles and permissions defined in the backend. For some operations, task assignment, record ownership, or the current workflow status may also affect whether a request is authorized.

The main access-control principles are:

1. Users must be authenticated before accessing protected endpoints.
2. Permission to perform an operation must be checked on the server side.
3. Restrictions related to user roles and task or ticket assignments must be enforced.
4. Hiding menus and buttons must not be treated as the only method of access protection.
5. Unauthorized requests must be rejected, and users must not be able to access information outside their permitted scope.
6. Both authorized and unauthorized access attempts must be tested for different roles.

## 4.6 Role Access Descriptions

### 4.6.1 Manager (`MANAGER`)

The Manager role has access to management areas of the system and hotel operations according to the implemented permissions.

Related areas of responsibility include:

- Viewing and managing room and guest information.
- Managing reservations and guest requests.
- Managing employees and tasks.
- Supervising housekeeping and maintenance operations.
- Managing assets and inventory.
- Reviewing purchase requests and expenses.
- Viewing reviews, notifications, and system events.

### 4.6.2 Reception (`RECEPTION`)

The Reception role is intended for activities related to guests and reception workflows.

Related areas of responsibility include:

- Viewing and managing guest information within the permitted scope.
- Performing permitted reservation operations.
- Viewing room information.
- Handling authorized reception and guest check-in/check-out workflows.
- Accessing guest requests within the assigned permissions.
- Accessing review- and task-related operations when the corresponding operations are permitted.

### 4.6.3 Housekeeping (`HOUSEKEEPING`)

Housekeeping staff can access only their assigned tasks and requests related to housekeeping activities.

The restrictions for this role include:

- Viewing and tracking assigned tasks.
- Handling housekeeping-related requests.
- Viewing room information in read-only mode.
- No manual modification of room statuses.
- No managerial access to tasks assigned to other employees.

### 4.6.4 Maintenance (`MAINTENANCE`)

Maintenance staff can access only maintenance tickets assigned to them.

Permitted operations for this role include:

- Viewing assigned tickets.
- Starting work on an assigned ticket.
- Recording the result and resolving the ticket.

The restrictions for this role include:

- No permission to create maintenance tickets.
- No permission to edit tickets.
- No permission to delete tickets.
- No permission to close tickets through management operations.
- No access to tickets that are not assigned to the user.

### 4.6.5 Inventory (`INVENTORY`)

The Inventory role is intended for inventory and purchasing activities within the defined permissions.

Related areas of responsibility include:

- Viewing and managing inventory items.
- Recording and tracking stock-in and stock-out movements.
- Reviewing low-stock information and related notifications.
- Managing food inventory information and expiry dates.
- Handling purchase requests within the permitted access scope.

## 4.7 Summary Role Access Matrix

The following table summarizes the work areas associated with each role. It does not confirm access to every operation within a module. Each operation's permission must be checked separately in the backend.

| Work Area | MANAGER | RECEPTION | HOUSEKEEPING | MAINTENANCE | INVENTORY |
|---|---|---|---|---|---|
| Dashboard | Management | Reception | Housekeeping | Maintenance | Inventory |
| Rooms | Management | Reception-related access | View only | Subject to permission | Subject to permission |
| Guests | Management | Reception-related access | Subject to permission | Subject to permission | Subject to permission |
| Reservations | Management | Permitted reservation operations | — | — | — |
| Housekeeping | Supervision | Subject to permission | Assigned tasks | — | — |
| Maintenance | Supervision | Subject to permission | — | Assigned tickets | — |
| Inventory | Management | — | — | — | Permitted inventory operations |
| Purchasing | Management | — | — | — | Permitted purchasing operations |
| Expenses | Management | — | — | — | Subject to permission |
| Employees | Management | — | — | — | — |
| Tasks | Management | Subject to permission | Assigned tasks | Related permitted operations | Subject to permission |
| Reviews | Management | Related permitted operations | — | — | — |
| Notifications | Management | Relevant notifications | Relevant notifications | Relevant notifications | Relevant notifications |

**Matrix notes:**

- **Management** means management-level access within the defined permissions.
- **View only** means read-only access without permission to modify information.
- **Assigned tasks** or **assigned tickets** means access is limited to records associated with the relevant user.
- **Subject to permission** means the actual operation must be checked against the implemented permissions. It must not be interpreted as unrestricted access.
- **—** means that no work access is listed in this summary. Backend permissions must still be checked before drawing a final conclusion.

## 4.8 Permission Verification Method

To complete the final access matrix, the following information must be reviewed and recorded for each important module and operation:

- API route and HTTP request method.
- Roles authorized to perform the operation.
- Conditions related to task assignment or record access.
- Expected behavior for unauthenticated users.
- Expected behavior for users with unauthorized roles.
- Test execution results and pass/fail status.

The results must be based on actual test execution. Permissions must not be inferred solely from role names or frontend page titles.

## 4.9 Guest Access Through QR Code

Guests do not have independent user accounts or a dedicated application panel.

A room-specific QR Code workflow is intended for services related to hotel rooms. By scanning the QR Code, a guest can submit a room-related service request and provide a review.

This workflow is intended to operate without requiring an independent guest account. The relationship between the QR Code, room, submitted request, and guest review must be verified through implementation review and final testing.

## 4.10 Conclusion

The Hotel Management System uses domain-specific modules to support the main hotel processes and defines five primary roles to separate user responsibilities.

Each role accesses specific areas of the system according to its permissions. In particular, housekeeping and maintenance employees are restricted to their assigned tasks and tickets. Guests are also intended to interact with room-related services through a QR Code workflow without requiring independent user accounts.

Completing this documentation requires final review of the APIs, verification of role behavior, and execution of access-control tests.

---

**Document version:** 1.0

**Document type:** Modules and User Roles

**Project:** Hotel Management System