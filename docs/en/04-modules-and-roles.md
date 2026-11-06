# 4. Modules and User Roles

## 4.1 Introduction

The Hotel Management System consists of several related modules, each covering part of the hotel's operational and management processes.

The backend is organized into separate Django applications. The frontend provides pages and sections through which users interact with these modules.

The system defines five main user roles: Manager, Reception, Housekeeping, Maintenance, and Inventory. Each role has a defined work scope and access permissions.

This document describes the modules, frontend pages, user roles, and their access scopes based on the reviewed project source code. It also distinguishes between frontend menu visibility and actual backend authorization.

## 4.2 Backend Modules

The main backend applications and their responsibilities are listed below:

| Django Application | Main Responsibility |
|---|---|
| `users` | User management, roles, authentication, and maintenance skills |
| `rooms` | Room information and room status management |
| `guests` | Guest information records |
| `reservations` | Reservation management and related guest check-in/check-out workflows |
| `housekeeping` | Housekeeping operations and activities |
| `maintenance` | Maintenance tickets and operations |
| `assets` | Hotel asset management |
| `inventory` | Inventory item and stock management |
| `food_expiry` | Food information and expiry-date management |
| `guest_requests` | Recording and tracking guest requests |
| `employees` | Employee information and account activation workflows |
| `tasks` | General task management, status, and assignment |
| `purchasing` | Purchase request management |
| `expenses` | Hotel expense recording and management |
| `reviews` | Guest reviews and feedback management |
| `notifications` | System notification management |
| `hotel_timeline` | Recording and displaying system events |

These applications are defined in the backend structure. Detailed models, operations, and API routes are covered in the relevant API and module implementation documentation.

## 4.3 Roles Defined in the System

The custom user model (`users.User`) defines five main application roles:

| Technical Role | General Responsibility |
|---|---|
| `MANAGER` | Managing and supervising hotel operations |
| `RECEPTION` | Handling guest-related and reservation activities |
| `HOUSEKEEPING` | Performing assigned housekeeping tasks |
| `MAINTENANCE` | Handling assigned maintenance tickets |
| `INVENTORY` | Managing inventory and purchasing-related activities |

The default role defined in the user model is `RECEPTION`.

In addition to user roles, the `MaintenanceSkill` model is available to define maintenance skills and associate them with employees. This structure can be used in workflows involving the assignment of maintenance activities.

## 4.4 Frontend Pages and Sections

The main frontend pages identified in the project are:

| Section | Pages |
|---|---|
| Authentication | Login, Activate Account |
| Dashboard and Account | Dashboard, Profile |
| Room and Guest Management | Rooms, Guests |
| Reservations | Reservations |
| Housekeeping | Housekeeping |
| Guest Requests | Guest Requests |
| Maintenance | Maintenance |
| Assets | Assets |
| Inventory | Inventory |
| Purchasing | Purchasing |
| Expenses | Expenses |
| Employees | Employees |
| Tasks | Tasks |
| Reviews | Reviews |
| Notifications | Notifications |
| System Events | Timeline |

Dashboard content also varies according to the user's role. For example, the housekeeping dashboard focuses on housekeeping-related tasks, while the maintenance dashboard displays information about the user's assigned maintenance tickets.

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

A menu item being visible in the frontend does not mean that every operation in its module is authorized. Final permission checks must be enforced by the backend.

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
- Using the Tasks section within its permitted operation scope, including workflows related to creating tasks from reviews.
- Viewing and handling reviews within the permitted scope.

Access to Tasks does not grant Reception unrestricted management privileges over the entire module. Permitted operations depend on backend permissions and the relevant workflow.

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

- Housekeeping staff cannot manually change room statuses.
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
- Maintenance staff cannot edit or delete tickets.
- They cannot close tickets through management operations.
- The general Tasks menu is not available to this role.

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
- Handling purchase requests within the permitted access scope.

## 4.7 Frontend Menu Visibility Matrix

The following table is based on the sidebar configuration in the frontend (`Sidebar.tsx`). It represents visible frontend menu items only and must not be interpreted as a complete API permission matrix.

| Section | MANAGER | RECEPTION | HOUSEKEEPING | MAINTENANCE | INVENTORY |
|---|---|---|---|---|---|
| Dashboard | ✓ | ✓ | ✓ | ✓ | ✓ |
| Rooms | ✓ | ✓ | ✓ | ✓ | ✓ |
| Guests | ✓ | ✓ | — | — | — |
| Reservations | ✓ | ✓ | — | — | — |
| Guest Requests | ✓ | ✓ | ✓ | ✓ | — |
| Housekeeping | ✓ | — | ✓ | — | — |
| Maintenance | ✓ | — | — | ✓ | — |
| Assets | ✓ | — | — | ✓ | — |
| Tasks | ✓ | ✓ | — | — | — |
| Inventory | ✓ | — | — | — | ✓ |
| Purchasing | ✓ | — | — | — | ✓ |
| Expenses | ✓ | — | — | — | — |
| Employees | ✓ | — | — | — | — |
| Reviews | ✓ | ✓ | — | — | — |
| Timeline | ✓ | — | — | — | — |
| Notifications | ✓ | ✓ | ✓ | ✓ | ✓ |

**Matrix notes:**

- ✓ means that the menu item is displayed for the corresponding role in the frontend.
- — means that the menu item is not displayed for that role.
- Direct URL and API access must be checked separately by the backend.
- A visible menu item does not imply unrestricted access to every operation in that section.
- Profile information and Logout are shared interface elements and are not treated as independent role-specific modules in this table.

## 4.8 Important Access Restrictions

### Room Access

According to the room permission class (`IsStaffCanViewRooms`):

- All five defined roles can view room information.
- Only Manager and Reception are allowed to perform requests that modify room information.
- Housekeeping, Maintenance, and Inventory have read-only access.

### Task Access

- Manager has management-level access to tasks.
- Reception has access to the Tasks section in the frontend, but this does not grant unrestricted management privileges.
- Some review-related workflows can be handled through Tasks. In this process, selecting an Asset and Maintenance Skill is relevant to the information required for task creation.
- Housekeeping staff follow their assigned tasks through the Housekeeping section.
- Maintenance staff use the Maintenance section to follow their assigned tickets.
- The general Tasks menu is not displayed for Housekeeping, Maintenance, or Inventory roles.

### Maintenance Ticket Access

- Maintenance staff can follow only tickets assigned to them.
- Their permitted operations include viewing, starting, and resolving tickets.
- Management operations such as creating, editing, deleting, and closing tickets are not available to this role.

### Purchasing Access

In the Purchasing section, requests are grouped according to their status:

- **Active:** Includes requests with `PENDING` and `APPROVED` statuses.
- **History:** Includes requests with `COMPLETED` and `REJECTED` statuses.

Moving a request to the History section does not delete it from the database. Request records are retained to preserve their history.

## 4.9 Guest and QR Code Feature Status

The current version of the system implements a guest workflow based on room-specific QR Codes. Guests do not need staff accounts or access to the staff dashboard to use this feature.

The implemented components include:

- A dedicated QR Code for each room.
- A signed-token mechanism that securely associates the QR Code with its corresponding room.
- A guest-facing interface for accessing room-related services.
- The ability for guests to submit service requests.
- A tracking code assigned to each submitted request.
- The ability to track a request using its tracking code.
- The ability to submit a review through the guest interface.

The related public backend endpoints include:

- `/api/public-guest-requests/`
- `/api/public-reviews/submit/`

This workflow is considered an implemented feature of the project. However, complete manual end-to-end testing—from scanning the QR Code through submitting and tracking a request and submitting a review—and recording the corresponding test evidence remain outstanding.

The implementation status of the feature should therefore be distinguished from the completion status of its manual testing.

## 4.10 Conclusion

The Hotel Management System contains 17 main backend applications and a corresponding set of frontend pages and sections.

Five main roles are defined in the user model: Manager, Reception, Housekeeping, Maintenance, and Inventory. Frontend menus are filtered according to the user's role, while the backend uses permission classes and record-assignment checks to control access to operations.

Housekeeping and Maintenance staff have restricted access to tasks and tickets related to their responsibilities. Room information is available in read-only mode to all roles, while room modification is restricted to Manager and Reception.

The room-specific QR Code workflow and guest interface have also been implemented. Purchasing requests are categorized into Active and History sections according to their status, while their records are retained in the system.

For complete documentation, the frontend menu visibility matrix must be maintained separately from the detailed API permission matrix and the results of role-based access tests. Complete manual testing and evidence recording for the guest workflow also remain outstanding.

---

**Document Version:** 1.2

**Last Updated:** 2026-11-06

**Document Type:** Modules and User Roles

**Project:** Hotel Management System