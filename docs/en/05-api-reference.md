# 5. API Reference

## 5.1. Introduction

Communication between the frontend and backend of the Hotel Management System is performed through HTTP-based APIs.

The backend uses Django REST Framework to receive, validate, and process requests. The results are generally returned to the frontend in JSON format.

The main API routes are defined in `config/urls.py`. Routes for individual modules are registered in the corresponding application `urls.py` files.

The main API prefix is:

`/api/`

Most resources use `DefaultRouter`. Therefore, in addition to collection routes, detail routes and custom actions may also be available.

## 5.2. Authentication and Dashboard

### 5.2.1. Authentication Endpoints

| Endpoint | HTTP Method | Description |
|---|---|---|
| `/api/token/` | POST | Login and obtain Access and Refresh Tokens |
| `/api/token/refresh/` | POST | Obtain a new Access Token using a Refresh Token |
| `/api/users/logout/` | POST | Log out and blacklist the Refresh Token |
| `/api/users/change-password/` | POST | Change the current user's password |

- Token revocation checking through the user's password hash is enabled using `CHECK_REVOKE_TOKEN`. Therefore, previously issued tokens are also rejected for authentication after a password change.

Authentication is based on JSON Web Tokens (JWT) using Simple JWT.

Protected requests send the access token through the following header:

`Authorization: Bearer <access_token>`

The main JWT settings are:

- Access Token lifetime: 15 minutes
- Refresh Token lifetime: 1 day
- Refresh Token rotation is enabled.
- The previous Refresh Token is blacklisted after rotation.
- When a password is changed, the user's previously issued Refresh Tokens are also blacklisted.

When a 401 response is received and a refresh token is available, the frontend attempts to obtain a new token and retry the original request.

The Logout endpoint requires a valid Access Token and receives the Refresh Token in the request body. The backend verifies that the token belongs to the authenticated user before blacklisting it.

**Note:** Blacklisting a Refresh Token during logout or token rotation does not, by itself, immediately invalidate an already issued Access Token. That token remains valid until expiration. However, after a password change, `CHECK_REVOKE_TOKEN` causes previously issued tokens to be rejected during authentication.

### 5.2.2. Dashboard

| Endpoint | HTTP Method | Description |
|---|---|---|
| `/api/dashboard/` | GET | Retrieve dashboard data according to the user's role |

The dashboard is available to authenticated users, and its data is adjusted according to the user's role.

Optional date-range parameters:

| Parameter | Description |
|---|---|
| `from` | Start date in `YYYY-MM-DD` format |
| `to` | End date in `YYYY-MM-DD` format |

This date range is used for the Manager dashboard's statistical and financial analysis. Reception also receives role-specific dashboard data, but does not receive the Manager's financial analysis.

If these parameters are omitted, the default date range starts on the first day of the current month and ends on the current date.

## 5.3. Main API Resources

The following routes were extracted from the backend URL configuration and ViewSets. The methods listed represent the actual operations provided or restricted by each resource; final access also depends on the user's role and ViewSet logic.

### 5.3.1. Rooms, Guests, and Reservations

| Resource | Endpoint | Main Methods | Description |
|---|---|---|---|
| Rooms | `/api/rooms/` | GET, POST, PUT, PATCH, DELETE | View and manage room information |
| Public rooms | `/api/public-rooms/` | GET | Public room information |
| Room QR token | `/api/rooms/<id>/qr-token/` | GET, POST | Retrieve or regenerate a room QR token |
| Guests | `/api/guests/` | GET, POST, PUT, PATCH, DELETE | Manage guest information |
| Reservations | `/api/reservations/` | GET, POST, PUT, PATCH | View, create, and update reservations |

Detail routes for resources implemented through ViewSets generally follow this pattern:

`/api/<resource>/<id>/`

Detail routes are generally used to retrieve individual records. Update and delete operations depend on the ViewSet implementation and its permissions.

**Room restriction:** The `status` field in the Room Serializer is read-only. Therefore, room status cannot be changed through the regular room update endpoint.

**Reservation restriction:** Direct reservation deletion is blocked by the backend. The custom `cancel` action must be used instead. Reservations can only be edited while their status is `PENDING` or `CONFIRMED`.

### 5.3.2. Housekeeping, Maintenance, and Guest Requests

| Resource | Endpoint | Main Methods | Description |
|---|---|---|---|
| Housekeeping | `/api/housekeeping/` | GET, POST, PUT, PATCH, DELETE | Managers can create, update, and delete tasks; completed tasks cannot be updated or deleted. Housekeeping employees can view assigned and unassigned tasks and perform permitted actions. |
| Maintenance | `/api/maintenance/` | GET, POST, PUT, PATCH, DELETE | Managers can manage tickets, but closed tickets cannot be deleted. Maintenance employees can only view, start, and resolve their assigned tickets. |
| Guest requests | `/api/guest-requests/` | GET | Retrieve guest request lists and details |
| Public guest request submission | `/api/public-guest-requests/` | POST | Submit a guest request using a room-specific QR code |
| Public request tracking | `/api/public-guest-requests/track/<tracking_code>/` | GET | Track a request using its tracking code |

The `guest-requests` resource uses `GenericViewSet` with list and retrieve mixins. Therefore, request creation is not provided through `POST /api/guest-requests/`. Guest request submission is handled through a separate public endpoint.

Housekeeping and maintenance employees have restricted access to guest requests according to request type and assignment.

### 5.3.3. Inventory and Food Management

| Resource | Endpoint | Main Methods | Description |
|---|---|---|---|
| Inventory items | `/api/inventory-items/` | GET, POST, PUT, PATCH, DELETE | View and manage inventory items |
| Stock movements | `/api/stock-movements/` | GET, POST | List, retrieve, and create stock movements |
| Foods | `/api/foods/` | GET | View the food catalog |
| Food items | `/api/food-items/` | GET | View food item information |
| Food stocks | `/api/food-stocks/` | GET, POST, PUT, PATCH, DELETE | View and manage food stock records |
| Food stock movements | `/api/food-stock-movements/` | GET, POST | View and create food stock movements |

**Access notes:**

- The `foods` and `food-items` resources use `ReadOnlyModelViewSet` and provide read-only operations.
- For `inventory-items`, managers can perform management operations, while Inventory staff can only view and retrieve records.
- For `stock-movements`, Managers and Inventory staff can list, retrieve, and create stock movements. Update and delete operations are not provided.
- For `food-stocks`, Managers can perform management operations, while Inventory staff can only view and create records.
- For `food-stock-movements`, Managers and Inventory staff can view and create records. Update and delete operations are blocked in the ViewSet.
- In `food-stocks`, records with existing stock movement history cannot be deleted.

### 5.3.4. Employees, Users, and Tasks

| Resource | Endpoint | Main Methods | Description |
|---|---|---|---|
| Employees | `/api/employees/` | GET, POST, PUT, PATCH, DELETE | Manage employee records |
| Account activation | `/api/activate-account/` | POST | Activate an employee account |
| Tasks | `/api/tasks/` | GET, POST, PUT, PATCH | View, create, and update tasks |
| Users | `/api/users/` | GET, POST, PUT, PATCH, DELETE | Manage user records |
| Current user profile | `/api/users/me/` | GET, PATCH | Retrieve and update the current user's profile |
| Change password | `/api/users/change-password/` | POST | Change the current user's password |
| Maintenance skills | `/api/users/maintenance-skills/` | GET | Retrieve maintenance skills |
| Task assignees | `/api/users/task-assignees/` | GET | Retrieve employees available for task assignment |
| User logout | `/api/users/logout/` | POST | Log out and blacklist the Refresh Token |

The `tasks` resource uses `ModelViewSet`, but task deletion is blocked by the backend. Access to task retrieval, creation, and updates is also controlled according to user roles and task assignments.

The `users/me/` endpoint is available to authenticated users, while management operations on the main `users` resource are restricted to managers.

### 5.3.5. Purchasing and Expenses

| Resource | Endpoint | Main Methods | Description |
|---|---|---|---|
| Purchase requests | `/api/purchases/` | GET, POST, PUT, PATCH | View, create, and update purchase requests |
| Expenses | `/api/expenses/` | GET, POST, PUT, PATCH | View, create, and update hotel expenses |

Deleting purchase requests is blocked by the backend. Purchase requests can only be updated while their status is `PENDING`.

Deleting expense records is also blocked to preserve financial records.

### 5.3.6. Reviews and Notifications

| Resource | Endpoint | Main Methods | Description |
|---|---|---|---|
| Management reviews | `/api/reviews/` | GET | View submitted reviews |
| Public reviews | `/api/public-reviews/` | GET | View published reviews |
| Public review submission | `/api/public-reviews/submit/` | POST | Submit a guest review using a room-specific QR code |
| Notifications | `/api/notifications/` | GET | View the current user's notifications |

The management review resource uses `ReadOnlyModelViewSet`. Replying to reviews and creating tasks from reviews are handled through custom actions.

The notification resource also uses `ReadOnlyModelViewSet`; notification read-state changes are handled through custom actions.

### 5.3.7. Assets and Preventive Maintenance

| Resource | Endpoint | Main Methods | Description |
|---|---|---|---|
| Assets | `/api/assets/` | GET, POST, PUT, PATCH, DELETE | View and manage hotel assets |
| Asset history | `/api/asset-history/` | GET | View asset change history |
| Preventive maintenance plans | `/api/preventive-maintenance-plans/` | GET, POST, PUT, PATCH, DELETE | View and manage preventive maintenance plans |
| Preventive maintenance records | `/api/preventive-maintenance-records/` | GET | View maintenance and service records |

Access to asset and preventive maintenance resources is restricted according to the user's role and the requested action.

For the Assets resource, deletion is permitted only when an asset has the `RETIRED` status.

### 5.3.8. System Timeline

| Resource | Endpoint | Main Method | Description |
|---|---|---|---|
| Timeline | `/api/timeline/` | GET | View recorded system events |

This resource is read-only and access is restricted to managers.

## 5.4. Custom Routes and Actions

In addition to standard ViewSet operations, some operations are implemented through custom actions.

### 5.4.1. Room QR Actions

| Endpoint | HTTP Method | Description |
|---|---|---|
| `/api/rooms/<id>/qr-token/` | GET | Retrieve the current room QR token |
| `/api/rooms/<id>/qr-token/` | POST | Generate a new token and invalidate the previous token |

This endpoint is restricted to the `MANAGER` and `RECEPTION` roles.

The QR token is generated using Django's signing mechanism and contains the room identifier and its dedicated nonce. Public guest requests validate that the token belongs to the requested room.

### 5.4.2. Reservation Actions

| Endpoint | HTTP Method | Description |
|---|---|---|
| `/api/reservations/<id>/confirm/` | POST | Confirm a reservation |
| `/api/reservations/<id>/cancel/` | POST | Cancel a reservation |
| `/api/reservations/<id>/check-in/` | POST | Check in a guest |
| `/api/reservations/<id>/check-out/` | POST | Check out a guest |

These actions are available to Managers and Reception staff. Confirmation is allowed only for `PENDING` reservations, while cancellation is allowed only for `PENDING` or `CONFIRMED` reservations.

### 5.4.3. Housekeeping Actions

| Endpoint | HTTP Method | Description |
|---|---|---|
| `/api/housekeeping/<id>/start/` | POST | Start a housekeeping task |
| `/api/housekeeping/<id>/complete/` | POST | Complete a housekeeping task |
| `/api/housekeeping/<id>/checklist/` | POST | Add an item to a checklist |
| `/api/housekeeping/<id>/checklist/<item_id>/complete/` | POST | Complete a checklist item |

Only Managers can add checklist items. Managers and Housekeeping employees can complete checklist items; Housekeeping employees can only do so for tasks assigned to them.

A housekeeping task can be completed only after all checklist items have been completed.

### 5.4.4. Maintenance Actions

| Endpoint | HTTP Method | Description |
|---|---|---|
| `/api/maintenance/<id>/start/` | POST | Start working on a maintenance ticket |
| `/api/maintenance/<id>/resolve/` | POST | Resolve a maintenance ticket |
| `/api/maintenance/<id>/close/` | POST | Close a maintenance ticket |

Maintenance employees can only view, start, and resolve their assigned tickets. A ticket can only be started in the `OPEN` state, resolved in the `IN_PROGRESS` state, and closed in the `RESOLVED` state. The `close` action is restricted to Managers. Tickets in the `CLOSED` state cannot be deleted.

### 5.4.5. Guest Request Actions

| Endpoint | HTTP Method | Description |
|---|---|---|
| `/api/guest-requests/<id>/start/` | POST | Start handling a guest request |
| `/api/guest-requests/<id>/complete/` | POST | Complete a guest request |
| `/api/guest-requests/<id>/cancel/` | POST | Cancel a guest request; Managers and Reception only |

Managers and Reception staff can perform management actions. Housekeeping and Maintenance employees can start or complete requests according to their request type and assignment. These employees are not allowed to cancel requests.

### 5.4.6. Notification Actions

| Endpoint | HTTP Method | Description |
|---|---|---|
| `/api/notifications/<id>/mark_as_read/` | POST | Mark one notification as read |
| `/api/notifications/mark_all_as_read/` | POST | Mark all of the user's notifications as read |
| `/api/notifications/unread_count/` | GET | Retrieve the number of unread notifications |

Users can access only notifications associated with their own accounts.

### 5.4.7. Employee and Task Actions

| Endpoint | HTTP Method | Description |
|---|---|---|
| `/api/employees/<id>/toggle_status/` | POST | Activate or deactivate an employee |
| `/api/tasks/<id>/complete/` | POST | Complete a task |

Changing an employee's active status is restricted to Managers.

In the Tasks module, access to task retrieval and status changes is controlled according to the user's role, task creator, assignment, and current task status. Task deletion is blocked through the API.

### 5.4.8. Purchase Request Actions

| Endpoint | HTTP Method | Description |
|---|---|---|
| `/api/purchases/<id>/approve/` | POST | Approve a purchase request |
| `/api/purchases/<id>/reject/` | POST | Reject a purchase request |
| `/api/purchases/<id>/complete/` | POST | Complete a purchase request |

All three actions are restricted to the `MANAGER` role.

Inventory staff can view and create purchase requests and edit requests in the `PENDING` state, but cannot approve, reject, or complete them.

Deleting purchase requests is blocked in the backend to preserve purchase records.

### 5.4.9. Review Actions

| Endpoint | HTTP Method | Description |
|---|---|---|
| `/api/reviews/<id>/reply/` | POST | Submit a staff reply to a review |
| `/api/reviews/<id>/create_task/` | POST | Create a task from a review |

These actions are available to Managers and Reception staff.

When creating a task from a review, the request can specify an assignee, asset, maintenance skill, and priority. If an asset is selected, its association with the review's room is validated. The selected maintenance skill must also match the assigned Maintenance employee's skills.

### 5.4.10. Preventive Maintenance Actions

| Endpoint | HTTP Method | Description |
|---|---|---|
| `/api/preventive-maintenance-plans/upcoming/` | GET | Retrieve upcoming maintenance plans |
| `/api/preventive-maintenance-plans/overdue/` | GET | Retrieve overdue maintenance plans |
| `/api/preventive-maintenance-plans/<id>/record-service/` | POST | Record a completed service |

The `record-service` action creates a service record, updates the next service date, and creates the associated expense record.

## 5.5. API Authentication and Authorization

### 5.5.1. General Settings

The default Django REST Framework settings in the project include:

- Default authentication method: `JWTAuthentication`
- Default permission: `IsAuthenticated`

Some endpoints are made publicly available through `AllowAny` or endpoint-specific permission settings. Public guest request and review submission endpoints also apply anonymous request throttling.

### 5.5.2. Main Resource Access Summary

| Resource | Main Roles and Restrictions |
|---|---|
| Rooms | All staff roles can view rooms; creation, update, and deletion are restricted to Managers and Reception. Room status is read-only. |
| Public Rooms | Public read-only access |
| Room QR Token | Managers and Reception only |
| Guests | Managers and Reception |
| Reservations | Managers and Reception; direct deletion is blocked. |
| Housekeeping | Managers and Housekeeping; Housekeeping employees can view assigned and unassigned tasks only. |
| Maintenance | Managers have management access; Maintenance employees can view, start, and resolve their assigned tickets only. |
| Guest Requests | Managers and Reception can access all requests; Housekeeping handles cleaning and supplies requests, while Maintenance handles maintenance requests within assignment restrictions. |
| Inventory Items | Managers can manage records; Inventory staff have read-only access. |
| Stock Movements | Managers and Inventory staff can list, retrieve, and create stock movements. |
| Foods | Managers and Inventory; read-only |
| Food Items | Managers and Inventory; read-only |
| Food Stocks | Managers can manage records; Inventory staff can view and create records only. |
| Food Stock Movements | Managers and Inventory; view and create are allowed, while update and delete are blocked. |
| Employees | Managers only |
| Employee Activation | Public endpoint with request throttling |
| Tasks | Managers, Reception, and employees according to task creator and assignment; deletion is blocked for all roles. |
| Purchasing | Managers and Inventory; updates are allowed only for pending requests; approval, rejection, and completion are restricted to Managers. |
| Expenses | Managers only; expense deletion is blocked. |
| Reviews | Managers and Reception for management; public viewing and submission use separate endpoints. |
| Notifications | Authenticated users, limited to their own notifications |
| Assets | Managers can manage records; Reception and Maintenance have read-only access. |
| Asset History | Managers, Reception, and Maintenance; read-only |
| Preventive Maintenance Plans | Managers have management access; Maintenance employees can view and perform permitted actions on assigned plans only. |
| Preventive Maintenance Records | Managers and Maintenance; Maintenance employees can view records for their assigned plans only. |
| Timeline | Managers only |
| Users | User management is restricted to Managers; authenticated users can view and update their own profiles, change their passwords, and log out by blacklisting their own refresh tokens. |
| Maintenance Skills | Authenticated users |
| Task Assignees | Managers and Reception; returns active Housekeeping, Maintenance, and Inventory employees, with optional filtering of Maintenance employees by skill. |
| Dashboard | Authenticated users, with role-specific data |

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
- Reception staff can view only tasks they created.
- Other employees can view only tasks assigned to them.
- Only Managers and Reception staff can create tasks.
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

| Field | Description |
|---|---|
| `room_id` | Room identifier |
| `qr_token` | Signed room-specific QR token |
| `request_type` | Request type |
| `description` | Request description |

The backend validates:

- That the room exists
- The QR token signature
- That the token belongs to the requested room
- That the room has an active stay
- That there is only one active stay for the room

If successful, the response includes the request ID and tracking code.

**Guest request tracking:**

`GET /api/public-guest-requests/track/<tracking_code>/`

This endpoint retrieves request information and status using the tracking code. In the current implementation, tracking depends on the stay remaining active.

**Note:** In the current implementation, QR tokens do not have a time-based expiration. Their validity is checked through Django signing and matching the room identifier and nonce. Generating a new token through POST changes the nonce and invalidates the previous token.

**Guest review submission:**

`POST /api/public-reviews/submit/`

Main request fields:

| Field | Description |
|---|---|
| `room_id` | Room identifier |
| `qr_token` | Signed room-specific QR token |
| `rating` | Submitted rating |
| `comment` | Review text; optional |

The backend validates the token and its association with the room. It also checks for an active stay and ensures that a review has not already been submitted for that stay.

**Public review retrieval:**

`GET /api/public-reviews/`

This endpoint returns published reviews only. Reviews can be filtered by room using the following query parameter:

`?room=<room_id>`

**Public room information:**

`GET /api/public-rooms/`

This endpoint provides public room information without requiring a staff account.
### 5.5.10. Request Throttling

Request throttling is configured through the REST Framework settings and endpoint-specific views:

- Anonymous requests: 100 requests per hour
- Authenticated user requests: 1,000 requests per hour
- Login: 5 requests per minute
- Employee account activation: 5 requests per hour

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

## 5.8. Conclusion

The Hotel Management System API is implemented using Django REST Framework. Main routes are registered through the routers of individual applications, and most resources use ViewSets.

Authentication is performed through JWT, while user access is controlled according to roles, defined permissions, and, in some cases, record assignments.

In addition to management APIs, the system provides public endpoints for viewing room information, submitting and tracking guest requests, and submitting reviews through room-specific QR codes.

This document serves as a reference for the routes, methods, actions, and main access restrictions found in the reviewed source code. Completing request and response schemas, practical examples, and comprehensive permission testing remains part of the remaining documentation work.

---

**Document version:** 1.2

**Last updated:** 2026-11-06

**Document type:** API Reference

**Project:** Hotel Management System
