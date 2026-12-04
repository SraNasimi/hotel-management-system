# 05 - API Reference

## 5.1. Introduction

Communication between the frontend and backend of the Hotel Management System is performed through HTTP-based APIs.

The backend uses Django REST Framework (DRF) to receive, validate, and process requests. Responses are generally returned to the frontend in JSON format.

The main API routes are defined in `config/urls.py`. Routes for individual modules are registered in their corresponding application `urls.py` files.

The main API prefix is:

`/api/`

Most resources use `DefaultRouter`. Therefore, in addition to collection and detail routes, custom actions may also be available. However, the existence of a route does not necessarily mean that all HTTP methods or user roles are permitted to access it.

This document describes the API routes, methods, custom actions, authentication mechanisms, and important access restrictions identified in the reviewed backend source code.

## 5.2. Authentication and Dashboard

### 5.2.1. Authentication Endpoints

| Endpoint                      | HTTP Method | Description                                     |
| ----------------------------- | ----------- | ----------------------------------------------- |
| `/api/token/`                 | POST        | Log in and obtain Access and Refresh Tokens     |
| `/api/token/refresh/`         | POST        | Obtain a new Access Token using a Refresh Token |
| `/api/users/logout/`          | POST        | Log out and blacklist the Refresh Token         |
| `/api/users/change-password/` | POST        | Change the current user's password              |

Authentication is based on JSON Web Tokens (JWT) using Simple JWT.

Protected requests send the Access Token through the following header:

`Authorization: Bearer <access_token>`

The main JWT settings are:

- Access Token lifetime: 15 minutes
- Refresh Token lifetime: 1 day
- Refresh Token rotation is enabled.
- The previous Refresh Token is blacklisted after rotation.
- When a password is changed, previously issued Refresh Tokens are also blacklisted.
- `CHECK_REVOKE_TOKEN` is enabled, causing previously issued Access Tokens to be rejected during authentication after a password change.

When a 401 response is received and a Refresh Token is available, the frontend attempts to obtain a new token and retry the original request.

The Logout endpoint requires a valid Access Token and receives the Refresh Token in the request body. The backend verifies that the token belongs to the authenticated user before blacklisting it.

**Important distinction:** Blacklisting a Refresh Token during logout or token rotation does not, by itself, immediately invalidate an already issued Access Token. That token remains valid until expiration. However, after a password change, `CHECK_REVOKE_TOKEN` causes previously issued Access Tokens to be rejected during authentication.

### 5.2.2. Dashboard

| Endpoint          | HTTP Method | Description                                          |
| ----------------- | ----------- | ---------------------------------------------------- |
| `/api/dashboard/` | GET         | Retrieve dashboard data according to the user's role |

The dashboard is available to authenticated users, and its response is adjusted according to the user's role.

Optional date-range parameters:

| Parameter | Description                       |
| --------- | --------------------------------- |
| `from`    | Start date in `YYYY-MM-DD` format |
| `to`      | End date in `YYYY-MM-DD` format   |

If these parameters are omitted, the default date range starts on the first day of the current month and ends on the current date.

An invalid date format or a start date later than the end date results in a 400 response.

The date range is used for the Manager dashboard's statistical and financial analysis. Reception also receives role-specific dashboard data, but does not receive the Manager's financial analysis.

Dashboard content by role:

- **Manager:** Room status, daily statistics, items requiring attention, upcoming reservations, recent activity, and financial and operational analysis.
- **Reception:** Room status, daily check-in and check-out statistics, new reservations, guest requests, notifications, upcoming reservations, and recent activity.
- **Housekeeping:** Assigned task statistics, cleaning and supplies requests, and notifications.
- **Maintenance:** Assigned maintenance ticket statistics, urgent tickets, maintenance requests, and notifications.
- **Inventory:** Total inventory items, low-stock items, and notifications.

## 5.3. Main API Resources

The following routes were identified from the backend URL configuration and ViewSets. The methods listed represent the operations provided or restricted by each resource. Final access also depends on the user's role, permissions, record assignments, and current record state.

### 5.3.1. Rooms, Guests, and Reservations

| Resource            | Endpoint                    | Main Methods                  | Description                                                   |
| ------------------- | --------------------------- | ----------------------------- | ------------------------------------------------------------- |
| Rooms               | `/api/rooms/`               | GET, POST, PUT, PATCH, DELETE | View and manage room information                              |
| Public room details | `/api/public-rooms/<id>/`   | GET                           | View public details of a specific room using a valid QR token |
| Room QR token       | `/api/rooms/<id>/qr-token/` | GET, POST                     | Retrieve or regenerate a room QR token                        |
| Guests              | `/api/guests/`              | GET, POST, PUT, PATCH, DELETE | Manage guest information                                      |
| Reservations        | `/api/reservations/`        | GET, POST, PUT, PATCH         | View, create, and update reservations                         |

Detail routes for resources implemented through ViewSets generally follow this pattern:

`/api/<resource>/<id>/`

The available operations on each resource depend on the ViewSet implementation and its permissions.

**Room restrictions:** The `status` and `is_active` fields in the Room Serializer are read-only. Therefore, operational room status and active/inactive state cannot be changed through the regular room update endpoint. Operational status is managed by the system's business logic.

**Public room restriction:** The `public-rooms` resource provides details for a specific room using its identifier and a valid QR token. It does not provide a public room-list endpoint.

**Reservation restriction:** Direct reservation deletion is blocked by the backend. The custom `cancel` action must be used instead. Reservations can only be edited while their status is `PENDING` or `CONFIRMED`.

### 5.3.2. Housekeeping, Maintenance, and Guest Requests

| Resource                        | Endpoint                                            | Main Methods                  | Description                                                                                                                                                                                      |
| ------------------------------- | --------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Housekeeping                    | `/api/housekeeping/`                                | GET, POST, PUT, PATCH, DELETE | Managers can create, update, and delete housekeeping tasks, subject to completed-task restrictions. Housekeeping employees can view assigned and unassigned tasks and perform permitted actions. |
| Maintenance                     | `/api/maintenance/`                                 | GET, POST, PUT, PATCH, DELETE | Managers can manage tickets. Maintenance employees can only view, start, and resolve their assigned tickets.                                                                                     |
| Guest requests                  | `/api/guest-requests/`                              | GET                           | Retrieve guest request lists and details                                                                                                                                                         |
| Public guest request submission | `/api/public-guest-requests/`                       | POST                          | Submit a guest request using a room-specific QR code                                                                                                                                             |
| Public request tracking         | `/api/public-guest-requests/track/<tracking_code>/` | GET                           | Track a request using its tracking code                                                                                                                                                          |

The `guest-requests` resource uses `GenericViewSet` with list and retrieve mixins. Therefore, request creation is not provided through `POST /api/guest-requests/`. Guest request submission is handled through a separate public endpoint.

Housekeeping and Maintenance employees have restricted access to guest requests according to request type and assignment.

### 5.3.3. Inventory and Food Management

| Resource             | Endpoint                     | Main Methods                  | Description                                |
| -------------------- | ---------------------------- | ----------------------------- | ------------------------------------------ |
| Inventory items      | `/api/inventory-items/`      | GET, POST, PUT, PATCH, DELETE | View and manage inventory items            |
| Stock movements      | `/api/stock-movements/`      | GET, POST                     | List, retrieve, and create stock movements |
| Foods                | `/api/foods/`                | GET                           | View the food catalog                      |
| Food items           | `/api/food-items/`           | GET                           | View food item information                 |
| Food stocks          | `/api/food-stocks/`          | GET, POST, PUT, PATCH, DELETE | View and manage food stock records         |
| Food stock movements | `/api/food-stock-movements/` | GET, POST                     | View and create food stock movements       |

**Access notes:**

- The `foods` and `food-items` resources use `ReadOnlyModelViewSet` and provide read-only operations.
- For `inventory-items`, Managers can perform management operations, while Inventory staff can only view and retrieve records.
- For `stock-movements`, Managers and Inventory staff can list, retrieve, and create stock movements. Update and delete operations are not provided.
- For `food-stocks`, Managers can perform management operations, while Inventory staff can only view and create records.
- For `food-stock-movements`, Managers and Inventory staff can view and create records. Update and delete operations are blocked in the ViewSet.
- In `food-stocks`, records with existing stock movement history cannot be deleted.
- Inventory quantities are changed through stock movements rather than direct quantity editing.

### 5.3.4. Employees, Users, and Tasks

| Resource             | Endpoint                         | Main Methods                  | Description                                      |
| -------------------- | -------------------------------- | ----------------------------- | ------------------------------------------------ |
| Employees            | `/api/employees/`                | GET, POST, PUT, PATCH         | View and manage employee records                 |
| Account activation   | `/api/activate-account/`         | POST                          | Activate an employee account                     |
| Tasks                | `/api/tasks/`                    | GET, POST, PUT, PATCH         | View, create, and update tasks                   |
| Users                | `/api/users/`                    | GET, POST, PUT, PATCH, DELETE | Manage user records                              |
| Current user profile | `/api/users/me/`                 | GET, PATCH                    | Retrieve and update the current user's profile   |
| Change password      | `/api/users/change-password/`    | POST                          | Change the current user's password               |
| Maintenance skills   | `/api/users/maintenance-skills/` | GET                           | Retrieve maintenance skills                      |
| Task assignees       | `/api/users/task-assignees/`     | GET                           | Retrieve employees available for task assignment |
| User logout          | `/api/users/logout/`             | POST                          | Log out and blacklist the Refresh Token          |

Permanent deletion of employee profiles through the Employees API is not permitted. Employee activation or deactivation is handled through a dedicated action.

The `tasks` resource uses `ModelViewSet`, but task deletion is blocked by the backend. Access to task retrieval, creation, and updates is controlled according to user roles and task assignments.

In the Users module, management operations on the main user resource are restricted to Managers. Authenticated users can retrieve and update their own profiles through `users/me/`.

### 5.3.5. Purchasing and Expenses

| Resource          | Endpoint          | Main Methods          | Description                                |
| ----------------- | ----------------- | --------------------- | ------------------------------------------ |
| Purchase requests | `/api/purchases/` | GET, POST, PUT, PATCH | View, create, and update purchase requests |
| Expenses          | `/api/expenses/`  | GET, POST, PUT, PATCH | View, create, and update hotel expenses    |

Deleting purchase requests is blocked by the backend. Purchase requests can only be updated while their status is `PENDING`. Approval, rejection, and completion are restricted to Managers.

Deleting expense records is also blocked to preserve financial records.

### 5.3.6. Reviews and Notifications

| Resource                 | Endpoint                      | Main Methods | Description                                         |
| ------------------------ | ----------------------------- | ------------ | --------------------------------------------------- |
| Management reviews       | `/api/reviews/`               | GET          | View submitted reviews                              |
| Public reviews           | `/api/public-reviews/`        | GET          | View published reviews                              |
| Public review submission | `/api/public-reviews/submit/` | POST         | Submit a guest review using a room-specific QR code |
| Notifications            | `/api/notifications/`         | GET          | View the current user's notifications               |

The management review resource uses `ReadOnlyModelViewSet`. Replying to reviews and creating tasks from reviews are handled through custom actions.

The notification resource also uses `ReadOnlyModelViewSet`; notification read-state changes are handled through custom actions.

Each authenticated user can access only notifications associated with their own account.

### 5.3.7. Assets and Preventive Maintenance

| Resource                       | Endpoint                               | Main Methods                  | Description                                  |
| ------------------------------ | -------------------------------------- | ----------------------------- | -------------------------------------------- |
| Assets                         | `/api/assets/`                         | GET, POST, PUT, PATCH, DELETE | View and manage hotel assets                 |
| Asset history                  | `/api/asset-history/`                  | GET                           | View asset change history                    |
| Preventive maintenance plans   | `/api/preventive-maintenance-plans/`   | GET, POST, PUT, PATCH, DELETE | View and manage preventive maintenance plans |
| Preventive maintenance records | `/api/preventive-maintenance-records/` | GET                           | View maintenance and service records         |

Access to asset and preventive maintenance resources is restricted according to the user's role and the requested action.

For the Assets resource, deletion is permitted only when an asset has the `RETIRED` status.

### 5.3.8. System Timeline

| Resource | Endpoint         | Main Method | Description                 |
| -------- | ---------------- | ----------- | --------------------------- |
| Timeline | `/api/timeline/` | GET         | View recorded system events |

This resource is read-only and access is restricted to Managers.

## 5.4. Custom Routes and Actions

In addition to standard ViewSet operations, some operations are implemented through custom actions.

### 5.4.1. Room QR Actions

| Endpoint                    | HTTP Method | Description                                            |
| --------------------------- | ----------- | ------------------------------------------------------ |
| `/api/rooms/<id>/qr-token/` | GET         | Retrieve the current room QR token                     |
| `/api/rooms/<id>/qr-token/` | POST        | Generate a new token and invalidate the previous token |

This endpoint is restricted to the `MANAGER` and `RECEPTION` roles.

The QR token is generated using Django's signing mechanism and the room's identifier and dedicated nonce. Public guest requests validate that the token belongs to the requested room.

Deactivating a room changes its nonce, invalidating previously issued QR tokens. A QR token that no longer matches the room's current state cannot be used to access guest features. Public guest endpoints also validate that the room is active.

### 5.4.2. Reservation Actions

| Endpoint                            | HTTP Method | Description           |
| ----------------------------------- | ----------- | --------------------- |
| `/api/reservations/<id>/confirm/`   | POST        | Confirm a reservation |
| `/api/reservations/<id>/cancel/`    | POST        | Cancel a reservation  |
| `/api/reservations/<id>/check-in/`  | POST        | Check in a guest      |
| `/api/reservations/<id>/check-out/` | POST        | Check out a guest     |

These actions are available to Managers and Reception staff. Confirmation is allowed only for `PENDING` reservations, while cancellation is allowed only for `PENDING` or `CONFIRMED` reservations.

### 5.4.3. Housekeeping Actions

| Endpoint                                               | HTTP Method | Description                  |
| ------------------------------------------------------ | ----------- | ---------------------------- |
| `/api/housekeeping/<id>/start/`                        | POST        | Start a housekeeping task    |
| `/api/housekeeping/<id>/complete/`                     | POST        | Complete a housekeeping task |
| `/api/housekeeping/<id>/checklist/`                    | POST        | Add an item to a checklist   |
| `/api/housekeeping/<id>/checklist/<item_id>/complete/` | POST        | Complete a checklist item    |

Only Managers can add checklist items. Managers and Housekeeping employees can complete checklist items; Housekeeping employees can only do so for tasks assigned to them.

A housekeeping task can be completed only after all checklist items have been completed.

### 5.4.4. Maintenance Actions

| Endpoint                         | HTTP Method | Description                           |
| -------------------------------- | ----------- | ------------------------------------- |
| `/api/maintenance/<id>/start/`   | POST        | Start working on a maintenance ticket |
| `/api/maintenance/<id>/resolve/` | POST        | Resolve a maintenance ticket          |
| `/api/maintenance/<id>/close/`   | POST        | Close a maintenance ticket            |

Maintenance employees can only view, start, and resolve their assigned tickets. A ticket can only be started in the `OPEN` state, resolved in the `IN_PROGRESS` state, and closed in the `RESOLVED` state. The `close` action is restricted to Managers.

Deleting tickets in the `CLOSED` state is not permitted.

### 5.4.5. Guest Request Actions

| Endpoint                             | HTTP Method | Description                                         |
| ------------------------------------ | ----------- | --------------------------------------------------- |
| `/api/guest-requests/<id>/start/`    | POST        | Start handling a guest request                      |
| `/api/guest-requests/<id>/complete/` | POST        | Complete a guest request                            |
| `/api/guest-requests/<id>/cancel/`   | POST        | Cancel a guest request; Managers and Reception only |

Managers and Reception staff can perform management actions. Housekeeping and Maintenance employees can start or complete requests according to their request type and assignment. These employees are not allowed to cancel requests.

### 5.4.6. Notification Actions

| Endpoint                                | HTTP Method | Description                                  |
| --------------------------------------- | ----------- | -------------------------------------------- |
| `/api/notifications/<id>/mark_as_read/` | POST        | Mark one notification as read                |
| `/api/notifications/mark_all_as_read/`  | POST        | Mark all of the user's notifications as read |
| `/api/notifications/unread_count/`      | GET         | Retrieve the number of unread notifications  |

Users can access only notifications associated with their own accounts.

### 5.4.7. Employee and Task Actions

| Endpoint                             | HTTP Method | Description                        |
| ------------------------------------ | ----------- | ---------------------------------- |
| `/api/employees/<id>/toggle_status/` | POST        | Activate or deactivate an employee |
| `/api/tasks/<id>/complete/`          | POST        | Complete a task                    |

Changing an employee's active status is restricted to Managers.

In the Tasks module, access to task retrieval and status changes is controlled according to the user's role, task creator, assignment, and current task status. Task deletion is blocked through the API.

### 5.4.8. Purchase Request Actions

| Endpoint                        | HTTP Method | Description                 |
| ------------------------------- | ----------- | --------------------------- |
| `/api/purchases/<id>/approve/`  | POST        | Approve a purchase request  |
| `/api/purchases/<id>/reject/`   | POST        | Reject a purchase request   |
| `/api/purchases/<id>/complete/` | POST        | Complete a purchase request |

All three actions are restricted to the `MANAGER` role.

Inventory staff can view and create purchase requests and edit requests in the `PENDING` state, but cannot approve, reject, or complete them.

Deleting purchase requests is blocked in the backend to preserve purchase records.

### 5.4.9. Review Actions

| Endpoint                         | HTTP Method | Description                      |
| -------------------------------- | ----------- | -------------------------------- |
| `/api/reviews/<id>/reply/`       | POST        | Submit a staff reply to a review |
| `/api/reviews/<id>/create_task/` | POST        | Create a task from a review      |

These actions are available to Managers and Reception staff.

When creating a task from a review, the request can specify an assignee, asset, maintenance skill, and priority. If an asset is selected, its association with the review's room is validated. The selected maintenance skill must also match the assigned Maintenance employee's skills.

### 5.4.10. Preventive Maintenance Actions

| Endpoint                                                 | HTTP Method | Description                         |
| -------------------------------------------------------- | ----------- | ----------------------------------- |
| `/api/preventive-maintenance-plans/upcoming/`            | GET         | Retrieve upcoming maintenance plans |
| `/api/preventive-maintenance-plans/overdue/`             | GET         | Retrieve overdue maintenance plans  |
| `/api/preventive-maintenance-plans/<id>/record-service/` | POST        | Record a completed service          |

The `record-service` action creates a service record, updates the next service date, and creates the associated expense record.

## 5.5. API Authentication and Authorization

### 5.5.1. General Settings

The default Django REST Framework settings in the project include:

- Default authentication method: `JWTAuthentication`
- Default permission: `IsAuthenticated`

Some endpoints are made publicly available through `AllowAny` or endpoint-specific permission settings. Public guest request and review submission endpoints also apply anonymous request throttling.

### 5.5.2. Main Resource Access Summary

| Resource                       | Main Roles and Restrictions                                                                                                                                                          |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Rooms                          | All staff roles can view rooms. Write operations are controlled by the relevant permissions. The `status` and `is_active` fields are read-only.                                      |
| Public Rooms                   | Public access to details of a specific room using a valid QR token; no public list endpoint                                                                                          |
| Room QR Token                  | Managers and Reception only                                                                                                                                                          |
| Guests                         | Managers and Reception                                                                                                                                                               |
| Reservations                   | Managers and Reception; direct deletion is blocked.                                                                                                                                  |
| Housekeeping                   | Managers and Housekeeping; Housekeeping employees can view assigned and unassigned tasks only.                                                                                       |
| Maintenance                    | Managers have management access; Maintenance employees can view, start, and resolve their assigned tickets only.                                                                     |
| Guest Requests                 | Managers and Reception can access all requests; Housekeeping handles cleaning and supplies requests, while Maintenance handles maintenance requests within assignment restrictions.  |
| Inventory Items                | Managers can manage records; Inventory staff have read-only access.                                                                                                                  |
| Stock Movements                | Managers and Inventory staff can list, retrieve, and create stock movements.                                                                                                         |
| Foods                          | Managers and Inventory; read-only                                                                                                                                                    |
| Food Items                     | Managers and Inventory; read-only                                                                                                                                                    |
| Food Stocks                    | Managers can manage records; Inventory staff can view and create records only.                                                                                                       |
| Food Stock Movements           | Managers and Inventory; view and create are allowed, while update and delete are blocked.                                                                                            |
| Employees                      | Managers only; permanent deletion of employee profiles is blocked through the API.                                                                                                   |
| Employee Activation            | Public endpoint with request throttling                                                                                                                                              |
| Tasks                          | Managers, Reception, and employees according to task creator and assignment; deletion is blocked for all roles.                                                                      |
| Purchasing                     | Managers and Inventory; updates are allowed only for pending requests; approval, rejection, and completion are restricted to Managers.                                               |
| Expenses                       | Managers only; expense deletion is blocked.                                                                                                                                          |
| Reviews                        | Managers and Reception for management; public viewing and submission use separate endpoints.                                                                                         |
| Notifications                  | Authenticated users, limited to their own notifications                                                                                                                              |
| Assets                         | Managers can manage records; Reception and Maintenance have read-only access.                                                                                                        |
| Asset History                  | Managers, Reception, and Maintenance; read-only                                                                                                                                      |
| Preventive Maintenance Plans   | Managers have management access; Maintenance employees can view and perform permitted actions on assigned plans only.                                                                |
| Preventive Maintenance Records | Managers and Maintenance; Maintenance employees can view records for their assigned plans only.                                                                                      |
| Timeline                       | Managers only                                                                                                                                                                        |
| Users                          | User management is restricted to Managers; authenticated users can view and update their own profiles, change their passwords, and log out by blacklisting their own Refresh Tokens. |
| Maintenance Skills             | Authenticated users                                                                                                                                                                  |
| Task Assignees                 | Managers and Reception; returns active Housekeeping, Maintenance, and Inventory employees, with optional filtering of Maintenance employees by skill.                                |
| Dashboard                      | Authenticated users, with role-specific data                                                                                                                                         |

### 5.5.3. Housekeeping Access Restrictions

Housekeeping employees can access only tasks assigned to them or tasks that have not yet been assigned.

They can start an unassigned task. When this happens, the task is automatically assigned to the employee who starts it.

Creating, updating, deleting, and adding new checklist items are restricted to Managers. Housekeeping employees can start and complete their assigned tasks and complete checklist items belonging to those tasks.

A task can only be completed after all checklist items have been completed.

Tasks in the `COMPLETED` state cannot be updated or deleted, even by Managers. Adding new checklist items to completed tasks is also prohibited.

### 5.5.4. Maintenance Employee Restrictions

According to `MaintenanceTicketPermission`, users with the `MAINTENANCE` role are allowed to execute only the following actions:

- `list`
- `retrieve`
- `start`
- `resolve`

Their queryset is also restricted to tickets assigned to the current employee.

Therefore, although the `close` action is defined, Maintenance employees are not authorized to execute it. They are also not allowed to create, update, or delete maintenance tickets.

### 5.5.5. Guest Request Access Restrictions

In the Guest Requests module:

- Managers and Reception staff can view all requests and perform management actions.
- Housekeeping employees can view `CLEANING` and `SUPPLIES` requests only.
- Maintenance employees can view `MAINTENANCE` requests only.
- Housekeeping and Maintenance employees can access only unassigned requests or requests assigned to themselves.
- Relevant department employees can start permitted requests in the `PENDING` state; starting an unassigned request automatically assigns it to the employee who starts it.
- Requests can only be completed in the `IN_PROGRESS` state, and Housekeeping and Maintenance employees can complete only requests assigned to themselves.
- Only Managers and Reception staff can cancel requests.
- Requests in the `COMPLETED` or `CANCELLED` state cannot be cancelled again.
- Guest request submission is not provided through the management ViewSet; it uses a separate public endpoint.

### 5.5.6. General Task Access Restrictions

In the Tasks module:

- Managers can access all tasks.
- Reception staff can view only tasks they created and that meet the conditions for tasks originating from reviews.
- Other employees can view only tasks assigned to them.
- Only Managers can create tasks through the Tasks module. Reception can create tasks through the permitted workflow for tasks originating from reviews.
- Reception staff cannot update or complete tasks.
- Non-manager employees can only update the status of tasks assigned to them; they cannot modify other task information.
- Non-manager employees can only change task status from `PENDING` to `IN_PROGRESS`, followed by `COMPLETED`.
- Managers can change task status according to the following allowed transitions:
  - `PENDING` to `IN_PROGRESS` or `CANCELLED`
  - `IN_PROGRESS` to `COMPLETED` or `CANCELLED`
- Completed or cancelled tasks cannot be edited.
- Task deletion is blocked through the API for all roles, including Managers. Managers can cancel active tasks but cannot delete them.

### 5.5.7. Purchasing and Expense Restrictions

In the Purchasing module:

- Managers and Inventory staff can view and create purchase requests.
- Purchase requests in the `PENDING` state can be updated by Managers and Inventory staff.
- Requests outside the `PENDING` state cannot be updated.
- Only Managers can approve or reject requests in the `PENDING` state.
- Only Managers can complete purchase requests after approval, while they are in the `APPROVED` state.
- Purchase request deletion is blocked through the API for all roles.

In the Expenses module:

- All management operations are restricted to Managers.
- Expense record deletion is blocked through the API.

### 5.5.8. Asset and Preventive Maintenance Restrictions

In the Assets module:

- Managers can view, create, and update assets.
- Reception and Maintenance employees have read-only access to assets and their history.
- Other roles cannot access the Assets module.
- Only Managers can delete assets, and deletion is allowed only when an asset has the `RETIRED` status.
- An asset cannot be moved while it has an active maintenance ticket.
- Changing an asset's status to `UNDER_MAINTENANCE` requires the asset to be associated with a room. If no active maintenance ticket exists, the backend automatically creates a high-priority ticket and, when a matching maintenance skill is available, assigns it to the first active employee with that skill.

In the Preventive Maintenance module:

- Managers can view, create, update, and delete preventive maintenance plans.
- Maintenance employees can view only plans assigned to them.
- Maintenance employees can retrieve their assigned active plans due within the next 30 days and their overdue plans.
- Managers and Maintenance employees can record services for accessible, active plans.
- More than one service record cannot be created for the same plan on the same day.
- Recording a service creates an expense record in the Expenses module and updates the plan's last service date and next due date.
- Service records are accessible only to Managers and Maintenance employees. Maintenance employees can view records only for plans assigned to them.

### 5.5.9. Public Guest Endpoints and QR Workflow

The system supports a guest-facing workflow based on room-specific QR codes. Guests do not need a staff account to submit requests or reviews.

A room-specific QR token is obtained through the following management endpoint:

`/api/rooms/<id>/qr-token/`

The GET method returns the current token, while the POST method generates a new token and invalidates the previous one. Access to this operation is restricted to the Manager and Reception roles.

**Guest request submission:**

`POST /api/public-guest-requests/`

Main request fields:

| Field          | Description                   |
| -------------- | ----------------------------- |
| `room_id`      | Room identifier               |
| `qr_token`     | Signed room-specific QR token |
| `request_type` | Request type                  |
| `description`  | Request description           |

The backend validates:

- That the room exists.
- That the room is active.
- The QR token signature.
- That the token belongs to the requested room.
- That exactly one active reservation exists with status `CHECKED_IN`.
- That the current date is within the stay period: on or after check-in and before check-out.

If no active stay exists, the request is rejected. If more than one active stay exists for the room, the backend returns a conflict response.

If successful, the response includes the request ID and tracking code.

**Guest request tracking:**

`GET /api/public-guest-requests/track/<tracking_code>/`

This endpoint retrieves request information and status using the tracking code. In the current implementation, tracking is available only while the associated reservation remains active, has status `CHECKED_IN`, and is within its valid date range. After the stay ends or becomes inactive, the request is no longer available through this public tracking endpoint.

**Important QR token details:**

QR tokens do not have a time-based expiration in the current implementation. Their validity is checked through Django signing and matching the room identifier and nonce.

Generating a new token through POST changes the nonce and invalidates the previous token. Deactivating a room also changes its nonce, invalidating previously issued tokens. Public guest endpoints additionally validate that the room is active.

**Guest review submission:**

`POST /api/public-reviews/submit/`

Main request fields:

| Field      | Description                   |
| ---------- | ----------------------------- |
| `room_id`  | Room identifier               |
| `qr_token` | Signed room-specific QR token |
| `rating`   | Submitted rating from 1 to 5  |
| `comment`  | Review text; optional         |

The backend validates that the room is active, the QR token is valid and belongs to the room, and exactly one active reservation has status `CHECKED_IN` within the valid stay dates.

It also checks that no review has already been submitted for the same reservation. Therefore, a maximum of one review can be submitted per reservation.

**Public review retrieval:**

`GET /api/public-reviews/`

This endpoint returns published reviews only. Reviews can be filtered by room using the following query parameter:

`?room=<room_id>`

**Public room details:**

`GET /api/public-rooms/<id>/?token=<qr_token>`

This endpoint provides public details for a specific room using a valid QR token. It does not provide a public room-list endpoint.

### 5.5.10. Request Throttling

Request throttling is configured through the REST Framework settings and endpoint-specific views:

- Anonymous requests: 100 requests per hour.
- Authenticated user requests: 1,000 requests per hour.
- Login: 5 requests per minute.
- Employee account activation: 5 requests per hour.

Public guest request and review submission endpoints also use anonymous request throttling.

## 5.6. Error Handling

The frontend processes unsuccessful HTTP responses through the `apiFetch` function.

For JSON responses, fields such as `detail` and `message`, along with selected validation fields, are examined to extract an appropriate error message.

Important API error categories include:

- **400 Bad Request:** Invalid input data or invalid operation conditions.
- **401 Unauthorized:** Authentication failure or invalid access credentials.
- **403 Forbidden:** Insufficient permission to perform an operation.
- **404 Not Found:** Requested resource does not exist.
- **405 Method Not Allowed:** Unsupported or blocked HTTP method.
- **409 Conflict:** A conflict in the current data state, where explicitly returned by an action.
- **429 Too Many Requests:** Request throttling limit exceeded.
- **5xx Server Errors:** Server-side failures.

These are general HTTP response categories. The exact response for each endpoint depends on its implementation and the request conditions.

The frontend converts errors into messages suitable for display in the user interface. Some errors are also handled through the global error-handling system.

## 5.7. Documentation Scope and Limitations

This document covers the routes, main methods, custom actions, and important access restrictions identified in the current source code. It is not yet a complete OpenAPI contract.

To complete the documentation for each endpoint, the following information must also be recorded:

1. Required and optional request fields.
2. Complete request and response schemas.
3. Query and path parameters.
4. All possible HTTP status codes.
5. Successful request and response examples.
6. Error response examples.
7. Permission classes and authorized roles.
8. Restrictions on access to assigned records.
9. The effect of each action on the corresponding resource state.

Routes automatically generated by `DefaultRouter` must also be considered alongside custom routes.

**Dashboard analysis limitations:** The current occupancy calculation is based on reservations whose check-in dates fall within the selected date range. Therefore, reservations that started before the range but overlap with it are not included. Room-night capacity is calculated using the total number of room records, rather than the number of active rooms on each day of the selected period.

### 5.7.1. Documentation and Testing Status

The route and permission descriptions in this document are based on the reviewed backend implementation. They should not be interpreted as evidence that every endpoint, HTTP method, role combination, and record-state condition has been manually tested.

Backend automated tests and frontend build validation are separate from comprehensive API integration and manual permission testing. Remaining verification should include:

- Testing the documented endpoints with valid and invalid request data.
- Checking access with each applicable staff role.
- Verifying access to assigned and unassigned records.
- Testing prohibited HTTP methods and state transitions.
- Recording representative successful and unsuccessful responses.
- Completing end-to-end testing of public QR-based guest workflows.

## 5.8. Conclusion

The Hotel Management System API is implemented using Django REST Framework. Main routes are registered through the routers of individual applications, and most resources use ViewSets.

Authentication is performed through JWT, while user access is controlled according to roles, defined permissions, and, in some cases, record assignments.

In addition to management APIs, the system provides public endpoints for viewing room details, submitting and tracking guest requests, and submitting reviews through room-specific QR codes.

This document serves as a reference for the routes, methods, actions, and main access restrictions found in the reviewed source code. Completing request and response schemas, practical examples, and comprehensive permission testing remains part of the remaining documentation work.

---

**Document version:** 1.5

**Last updated:** 2026-12-04

**Document type:** API Reference

**Project:** Hotel Management System
