# 4. Modules and User Roles

## 4.1 Introduction

The Hotel Management System consists of several related modules, each covering part of the hotel's operational and management processes.

The backend is organized into separate Django applications. The frontend provides pages and sections through which users interact with these modules.

The system defines five main user roles: Manager, Reception, Housekeeping, Maintenance, and Inventory. Each role has a defined work scope and access permissions.

The user interface supports both Persian and English. Its layout direction is adjusted according to the selected language, supporting both RTL and LTR interfaces.

This document describes the modules, frontend pages, user roles, and their access scopes based on the reviewed project structure and implementation. It also distinguishes between frontend menu visibility and actual backend authorization.

## 4.2 Backend Modules

The main backend applications and their responsibilities are listed below:

| Django Application | Main Responsibility                                                   |
| ------------------ | --------------------------------------------------------------------- |
| `users`            | User management, roles, authentication, and maintenance skills        |
| `rooms`            | Room information, active status, and operational status management    |
| `guests`           | Guest information records                                             |
| `reservations`     | Reservation management and related guest check-in/check-out workflows |
| `housekeeping`     | Housekeeping operations and activities                                |
| `maintenance`      | Maintenance tickets and operations                                    |
| `assets`           | Hotel asset management                                                |
| `inventory`        | Inventory item and stock management                                   |
| `food_expiry`      | Food information and expiry-date management                           |
| `guest_requests`   | Recording and tracking guest requests                                 |
| `employees`        | Employee information and account activation workflows                 |
| `tasks`            | General task management, status, and assignment                       |
| `purchasing`       | Purchase request management                                           |
| `expenses`         | Hotel expense recording and management                                |
| `reviews`          | Guest reviews and feedback management                                 |
| `notifications`    | System notification management                                        |
| `hotel_timeline`   | Recording and displaying system events                                |

These applications are defined in the backend structure. Detailed models, operations, and API routes are covered in the relevant API and module implementation documentation.

## 4.3 Roles Defined in the System

The custom user model (`users.User`) defines five main application roles:

| Technical Role | General Responsibility                               |
| -------------- | ---------------------------------------------------- |
| `MANAGER`      | Managing and supervising hotel operations            |
| `RECEPTION`    | Handling guest-related and reservation activities    |
| `HOUSEKEEPING` | Performing assigned housekeeping tasks               |
| `MAINTENANCE`  | Handling assigned maintenance tickets                |
| `INVENTORY`    | Managing inventory and purchasing-related activities |

The default role defined in the user model is `RECEPTION`.

In addition to user roles, the `MaintenanceSkill` model is available to define maintenance skills and associate them with employees. This structure supports workflows involving required skills and the assignment of maintenance activities.

## 4.4 Frontend Pages and Sections

The main frontend pages identified in the project are:

| Section                   | Pages                   |
| ------------------------- | ----------------------- |
| Authentication            | Login, Activate Account |
| Dashboard and Account     | Dashboard, Profile      |
| Room and Guest Management | Rooms, Guests           |
| Reservations              | Reservations            |
| Housekeeping              | Housekeeping            |
| Guest Requests            | Guest Requests          |
| Maintenance               | Maintenance             |
| Assets                    | Assets                  |
| Inventory                 | Inventory               |
| Purchasing                | Purchasing              |
| Expenses                  | Expenses                |
| Employees                 | Employees               |
| Tasks                     | Tasks                   |
| Reviews                   | Reviews                 |
| Notifications             | Notifications           |
| System Events             | Timeline                |

In addition to the main pages, the frontend provides features such as a room availability calendar. This calendar allows users to review room availability and reservation-related information across selected date ranges.

Dashboard content also varies according to the user's role. For example, the housekeeping dashboard focuses on housekeeping-related tasks, while the maintenance dashboard displays information about the user's assigned maintenance tickets.

The existence of a page in the frontend does not necessarily mean that it is displayed in every role's menu or that every operation on that page is authorized.

## 4.5 Access Control Principles

Access control is based on the user's role and the permissions defined in the backend.

Two components participate in access control:

1. **Frontend:** Filters visible menus and pages according to the user's role.
2. **Backend:** Uses permission classes and access checks to determine whether a request is authorized.

The backend defines several permission classes for roles and access scopes, including:

- `IsManager`
- `IsManagerOrReception`
- `IsManagerOrHousekeeping`
- `IsManagerOrMaintenance`
- `IsManagerOrInventory`
- `IsManagerOrAssignedEmployee`
- `IsStaffCanViewRooms`

For some operations, task or ticket assignment and record ownership also affect the user's access scope.

A menu item being visible in the frontend does not mean that every operation in its module is authorized. Final permission checks must be enforced by the backend. Similarly, hiding a menu item does not replace backend API authorization.

## 4.6 Role Descriptions and Responsibilities

### 4.6.1 Manager (`MANAGER`)

The Manager is the main administrative role and has access to various management and operational sections.

The Manager sidebar includes:

- Dashboard
- Rooms
- Guests
- Reservations
- Guest Requests
- Housekeeping
- Maintenance
- Assets
- Tasks
- Inventory
- Purchasing
- Expenses
- Employees
- Reviews
- Timeline
- Notifications

The main responsibilities of this role include supervising hotel operations, managing information, following up on requests, managing employees, and reviewing the performance of different departments.

The Manager can perform management operations in the relevant modules according to the permissions defined in the backend. Certain sensitive operations, such as approving, rejecting, and completing purchase requests and closing maintenance tickets, are also restricted to this role.

### 4.6.2 Reception (`RECEPTION`)

The Reception role is designed for guest-related activities and reception workflows.

The Reception sidebar includes:

- Dashboard
- Rooms
- Guests
- Reservations
- Guest Requests
- Tasks
- Reviews
- Notifications

Its main responsibilities include:

- Viewing and managing guest information within the permitted scope.
- Performing authorized reservation operations.
- Viewing room information and performing authorized room-related operations.
- Following up on guest requests.
- Viewing tasks related to Review workflows within the defined permission scope.
- Viewing and handling reviews within the permitted scope.

Access to Tasks is restricted and does not grant Reception management-level privileges over the module. In the backend, this role's access is limited to eligible tasks associated with a Review, an Asset, and a Maintenance Skill. Reception is not permitted to edit or complete these tasks through its restricted access.

### 4.6.3 Housekeeping (`HOUSEKEEPING`)

The Housekeeping role is responsible for cleaning and preparing hotel rooms.

The Housekeeping sidebar includes:

- Dashboard
- Rooms
- Guest Requests
- Housekeeping
- Notifications

Its work scope includes:

- Viewing and tracking assigned tasks through the Housekeeping section.
- Performing housekeeping operations related to assigned tasks.
- Handling housekeeping-related guest requests within its responsibilities.
- Viewing room information and status in read-only mode.
- Viewing relevant notifications.

Important restrictions:

- Housekeeping staff cannot manually change the operational status of rooms.
- This role does not have access to the general Tasks menu.
- Housekeeping duties and assigned tasks are managed through the Housekeeping section.
- Housekeeping staff are limited to tasks and requests related to their responsibilities.
- The Reviews section is not included in this role's sidebar.

### 4.6.4 Maintenance (`MAINTENANCE`)

The Maintenance role is designed for handling maintenance tickets and technical hotel operations.

The Maintenance sidebar includes:

- Dashboard
- Rooms
- Guest Requests
- Maintenance
- Assets
- Notifications

Its work scope includes:

- Viewing maintenance tickets assigned to the current employee.
- Starting work on assigned tickets.
- Recording results and resolving tickets.
- Viewing maintenance-related guest requests within the permitted scope.
- Viewing room information.
- Accessing the Assets section within the relevant permission scope.

Important restrictions:

- Maintenance staff can access only tickets assigned to them.
- This role is not permitted to create new maintenance tickets.
- Maintenance staff cannot directly edit or delete tickets.
- They cannot close tickets through management operations.
- Their permitted ticket workflow consists of starting and resolving assigned tickets.
- The general Tasks menu is not available to this role.

In the current workflow, starting work changes a ticket's status from `OPEN` to `IN_PROGRESS`, while resolving it changes the status from `IN_PROGRESS` to `RESOLVED`. Closing a ticket and changing its status to `CLOSED` is restricted to the Manager.

### 4.6.5 Inventory (`INVENTORY`)

The Inventory role is responsible for inventory management and purchasing-related activities.

The Inventory sidebar includes:

- Dashboard
- Rooms
- Inventory
- Purchasing
- Notifications

Its responsibilities include:

- Viewing and managing inventory items within the permitted scope.
- Tracking stock levels.
- Identifying low-stock items.
- Viewing inventory-related notifications.
- Recording and tracking purchase requests within the permitted access scope.

In the Purchasing section, Inventory can create purchase requests and edit pending requests within its defined permissions. Some operations, such as approving, rejecting, or completing requests, are restricted to the Manager. Therefore, access to the Purchasing section does not grant Inventory all management privileges.

## 4.7 Frontend Menu Visibility Matrix

The following table is based on the sidebar configuration in the frontend (`Sidebar.tsx`). It represents visible frontend menu items only and must not be interpreted as a complete API permission matrix.

| Section        | MANAGER | RECEPTION | HOUSEKEEPING | MAINTENANCE | INVENTORY |
| -------------- | ------- | --------- | ------------ | ----------- | --------- |
| Dashboard      | ✓       | ✓         | ✓            | ✓           | ✓         |
| Rooms          | ✓       | ✓         | ✓            | ✓           | ✓         |
| Guests         | ✓       | ✓         | —            | —           | —         |
| Reservations   | ✓       | ✓         | —            | —           | —         |
| Guest Requests | ✓       | ✓         | ✓            | ✓           | —         |
| Housekeeping   | ✓       | —         | ✓            | —           | —         |
| Maintenance    | ✓       | —         | —            | ✓           | —         |
| Assets         | ✓       | —         | —            | ✓           | —         |
| Tasks          | ✓       | ✓         | —            | —           | —         |
| Inventory      | ✓       | —         | —            | —           | ✓         |
| Purchasing     | ✓       | —         | —            | —           | ✓         |
| Expenses       | ✓       | —         | —            | —           | —         |
| Employees      | ✓       | —         | —            | —           | —         |
| Reviews        | ✓       | ✓         | —            | —           | —         |
| Timeline       | ✓       | —         | —            | —           | —         |
| Notifications  | ✓       | ✓         | ✓            | ✓           | ✓         |

**Matrix notes:**

- ✓ means that the menu item is displayed for the corresponding role in the frontend.
- — means that the menu item is not displayed for that role.
- Direct URL and API access must be checked separately by the backend.
- A visible menu item does not imply unrestricted access to every operation in that section.
- Profile information and Logout are shared interface elements and are not treated as independent role-specific modules in this table.
- Persian and English language support, including RTL/LTR layout direction, is provided at the interface level and is not restricted to a specific role.

## 4.8 Important Access Restrictions

### Room Access

According to the room permission class (`IsStaffCanViewRooms`):

- All five defined roles can view room information.
- Manager and Reception are allowed to perform requests that modify editable room information.
- Housekeeping, Maintenance, and Inventory have read-only access.
- The `status` and `is_active` fields are read-only in the room serializer and cannot be changed through the regular room update operation.

The room model distinguishes between two separate concepts:

- **Room active status (`is_active`):** Indicates whether the room is active in the system's operational lifecycle.
- **Room operational status (`status`):** Represents states such as `AVAILABLE`, `OCCUPIED`, `CLEANING`, and `MAINTENANCE`.

The operational status is updated according to reservation, housekeeping, and maintenance information. Staff do not manually change it through regular room management operations.

The room availability calendar also allows users to review room status and reservation-related information across selected date ranges. This feature supports room availability checks and reservation planning.

### Task Access

- Manager has management-level access to tasks.
- Reception has access to the Tasks section in the frontend, but this does not grant unrestricted management privileges.
- Tasks visible to Reception are restricted to eligible tasks associated with a Review, an Asset, and a Maintenance Skill.
- Reception cannot edit or complete tasks through its restricted access.
- Housekeeping staff follow their assigned tasks through the Housekeeping section.
- Maintenance staff use the Maintenance section to follow their assigned tickets.
- The general Tasks menu is not displayed for Housekeeping, Maintenance, or Inventory roles.
- Deleting tasks through the API is not permitted under the current implementation.

### Maintenance Ticket Access

- Maintenance staff can view and follow only tickets assigned to them.
- Their permitted operations include viewing, starting, and resolving tickets.
- Creating and closing tickets are restricted to the Manager.
- Maintenance staff cannot directly edit or delete tickets.
- Ticket access is controlled according to both the user's role and ticket assignment.

### Purchasing Access

In the Purchasing section, requests are grouped according to their status:

- **Active:** Includes requests with `PENDING` and `APPROVED` statuses.
- **History:** Includes requests with `COMPLETED` and `REJECTED` statuses.

Moving a request to the History section does not delete it from the database. Request records are retained to preserve their history.

Under the current permissions:

- Manager and Inventory can view and create purchase requests.
- Inventory can edit pending requests within its defined permission scope.
- Approving or rejecting requests and completing purchases are management operations restricted to the Manager.
- Deleting purchase requests through the API is not permitted.

Part of this workflow has undergone manual testing, including creating requests, editing requests in permitted statuses, approving, rejecting, and completing requests as Manager, and checking the display of requests in the Active and History sections. However, comprehensive manual testing of this module and complete evidence recording remain outstanding.

## 4.9 Guest and QR Code Feature Status

The current version of the system implements a guest workflow based on room-specific QR Codes. Guests do not need staff accounts or access to the staff dashboard to use this feature.

The implemented components include:

- A dedicated QR Code for each room.
- A signed-token mechanism that associates the QR Code with its corresponding room.
- Token validation using the room identifier and its associated nonce.
- A public guest interface for accessing room-related services.
- The ability for guests to submit service requests.
- A tracking code assigned to each submitted request.
- The ability to track a request using its tracking code.
- The ability to submit a Review through the guest interface.

Submitting a new guest request requires an active room, a valid QR token, and exactly one active stay for that room. Public request tracking is also available only while the related stay remains active.

Review submission requires a valid QR token, an active room, and exactly one reservation with `CHECKED_IN` status within its stay dates. Review ratings range from 1 to 5, and only one Review can be submitted per reservation.

Deactivating a room changes its QR nonce and invalidates the previously issued token. As a result, the previous QR Code cannot be used to access guest features for that inactive room. Existing guest request records remain preserved in the system.

The related public backend endpoints include:

- `/api/public-guest-requests/`
- `/api/public-guest-requests/track/<tracking_code>/`
- `/api/public-reviews/submit/`

Part of this workflow has undergone manual testing, including opening the QR Code for room 104, submitting a guest request, changing its status from `PENDING` to `IN_PROGRESS` and then to `COMPLETED`, and checking the response to a duplicate Review submission.

However, comprehensive manual testing of all scenarios—including valid, invalid, and inactive-room QR Codes, request tracking, and complete evidence recording—remains outstanding.

The implementation status of the feature should therefore be distinguished from the completion status of its manual testing.

## 4.10 Preventive Maintenance

In addition to handling maintenance tickets, the system supports preventive maintenance scheduling.

This feature allows room maintenance periods to be scheduled in advance. The related process can start scheduled room maintenance according to the defined schedule. It complements the maintenance ticket workflow but serves a different purpose:

- **Ticket-based maintenance:** Used to record and follow up on maintenance problems and requests.
- **Preventive maintenance:** Used to plan maintenance activities for specific periods in advance.

The purpose of this feature is to support maintenance planning and reduce reliance on reactive maintenance after a problem occurs.

Detailed information about its models, scheduling, and execution operations is covered in the relevant maintenance module and API documentation.

## 4.11 Conclusion

The Hotel Management System contains 17 main backend applications and a corresponding set of frontend pages and sections.

Five main roles are defined in the user model: Manager, Reception, Housekeeping, Maintenance, and Inventory. Frontend menus are filtered according to the user's role, while the backend uses permission classes and record-assignment checks to control access to operations.

Housekeeping and Maintenance staff have restricted access to tasks and tickets related to their responsibilities. Room information is available for viewing to all five roles, while modifications to editable room information are restricted to Manager and Reception. The `is_active` and `status` room fields are read-only through the regular room update operation. Room active status and operational status are separate concepts.

The room availability calendar and preventive maintenance scheduling are available alongside the other management and operational features. The room-specific QR Code workflow and guest interface have also been implemented. Part of this workflow has undergone manual testing, but comprehensive testing and evidence recording remain outstanding.

Purchasing requests are categorized into Active and History sections according to their status, while their records are retained in the system. Initial practical testing has been performed for the purchasing workflow, but comprehensive manual testing and evidence recording are not yet complete.

For complete documentation, the frontend menu visibility matrix must be maintained separately from the detailed API permission matrix and the results of role-based access tests. Comprehensive manual testing and evidence recording for both the guest workflow and the purchasing module also remain outstanding.

---

**Document Version:** 1.6

**Last Updated:** 2026-12-04

**Document Type:** Modules and User Roles

**Project:** Hotel Management System
