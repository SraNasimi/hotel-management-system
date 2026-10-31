# 5. API Reference

## 5.1. Introduction

Communication between the frontend and backend of the Hotel Management System is performed through HTTP-based APIs.

The backend uses Django REST Framework to receive, validate, and process requests. The results are generally returned to the frontend in JSON format.

The main API routes are defined in `config/urls.py`. Routes for individual modules are registered in the corresponding application `urls.py` files.

The main API prefix is:

`/api/`

## 5.2. Authentication and Dashboard

| Endpoint | HTTP Method | Description |
|---|---|---|
| `/api/token/` | POST | Login and obtain JWT tokens |
| `/api/token/refresh/` | POST | Obtain a new access token using a refresh token |
| `/api/dashboard/` | GET | Retrieve dashboard data |

Authentication is based on JSON Web Tokens (JWT) using Simple JWT.

Protected requests send the access token through the following header:

`Authorization: Bearer <access_token>`

When a 401 response is received and a refresh token is available, the frontend attempts to obtain a new access token and retry the original request.

## 5.3. Main API Resources

The following routes were extracted from the backend URL configuration.

### 5.3.1. Rooms, Guests, and Reservations

| Resource | Endpoint | Standard Methods | Description |
|---|---|---|---|
| Rooms | `/api/rooms/` | GET, POST | View and manage rooms |
| Public rooms | `/api/public-rooms/` | GET | Public read-only room information |
| Guests | `/api/guests/` | GET, POST | Manage guest information |
| Reservations | `/api/reservations/` | GET, POST | Manage reservations |

Detail endpoints follow the general pattern:

`/api/<resource>/<id>/`

For resources implemented using `ModelViewSet`, detail operations generally include GET, PUT, PATCH, and DELETE. However, the actual permission for each operation depends on the corresponding Permission Class and ViewSet implementation.

### 5.3.2. Housekeeping, Maintenance, and Guest Requests

| Resource | Endpoint | Standard Methods | Description |
|---|---|---|---|
| Housekeeping | `/api/housekeeping/` | GET, POST | Manage housekeeping tasks |
| Maintenance | `/api/maintenance/` | GET, POST | Manage maintenance tickets |
| Guest requests | `/api/guest-requests/` | GET, POST | Manage submitted guest requests |
| Public guest request submission | `/api/public-guest-requests/` | POST | Submit a request without a staff account |
| Public request tracking | `/api/public-guest-requests/track/<tracking_code>/` | GET | Track a request using its tracking code |

### 5.3.3. Inventory and Food Management

| Resource | Endpoint | Standard Methods | Description |
|---|---|---|---|
| Inventory items | `/api/inventory-items/` | GET, POST | Manage inventory items |
| Stock movements | `/api/stock-movements/` | GET, POST | Create and view stock movements |
| Foods | `/api/foods/` | GET | View the food catalog |
| Food items | `/api/food-items/` | GET | View food item information |
| Food stocks | `/api/food-stocks/` | GET, POST | Manage food stock records |
| Food stock movements | `/api/food-stock-movements/` | GET, POST | Create and view food stock movements |

**Note:** The `foods` and `food-items` resources use `ReadOnlyModelViewSet` and provide read-only operations.

For `food-stocks` and `food-stock-movements`, Inventory staff have more limited access than managers. Inventory staff can view and create records, but not perform every management operation.

### 5.3.4. Employees, Users, and Tasks

| Resource | Endpoint | Standard Methods | Description |
|---|---|---|---|
| Employees | `/api/employees/` | GET, POST | Manage employee records |
| Account activation | `/api/activate-account/` | POST | Activate an employee account |
| Tasks | `/api/tasks/` | GET, POST | View and create tasks |
| Users | `/api/users/` | GET, POST | Manage user records |
| Current user profile | `/api/users/me/` | GET, PATCH | Retrieve and update the current user's profile |
| Change password | `/api/users/change-password/` | POST | Change the current user's password |
| Maintenance skills | `/api/users/maintenance-skills/` | GET | Retrieve maintenance skills |
| Task assignees | `/api/users/task-assignees/` | GET | Retrieve employees available for task assignment |

The standard methods shown in the table apply to the corresponding ViewSets. Actual access depends on the backend permission rules.

### 5.3.5. Purchasing and Expenses

| Resource | Endpoint | Standard Methods | Description |
|---|---|---|---|
| Purchase requests | `/api/purchases/` | GET, POST | View and create purchase requests |
| Expenses | `/api/expenses/` | GET, POST | Manage hotel expenses |

### 5.3.6. Reviews and Notifications

| Resource | Endpoint | Standard Methods | Description |
|---|---|---|---|
| Management reviews | `/api/reviews/` | GET | View reviews |
| Public reviews | `/api/public-reviews/` | GET | View published public reviews |
| Public review submission | `/api/public-reviews/submit/` | POST | Submit a guest review |
| Notifications | `/api/notifications/` | GET | View the current user's notifications |

The management review and notification resources use read-only ViewSets. State-changing operations are provided through custom actions.

### 5.3.7. Assets and Preventive Maintenance

| Resource | Endpoint | Standard Methods | Description |
|---|---|---|---|
| Assets | `/api/assets/` | GET, POST | Manage hotel assets |
| Asset history | `/api/asset-history/` | GET | View asset change history |
| Preventive maintenance plans | `/api/preventive-maintenance-plans/` | GET, POST | Manage preventive maintenance plans |
| Preventive maintenance records | `/api/preventive-maintenance-records/` | GET | View maintenance and service records |

### 5.3.8. System Timeline

| Resource | Endpoint | Standard Method | Description |
|---|---|---|---|
| Timeline | `/api/timeline/` | GET | View recorded system events |

## 5.4. Custom Routes and Actions

In addition to standard ViewSet operations, some operations are implemented through custom actions.

The following routes and HTTP methods match the action definitions in the reviewed source code.

### 5.4.1. Reservation Actions

| Endpoint | HTTP Method | Description |
|---|---|---|
| `/api/reservations/<id>/confirm/` | POST | Confirm a reservation |
| `/api/reservations/<id>/cancel/` | POST | Cancel a reservation |
| `/api/reservations/<id>/check-in/` | POST | Check in a guest |
| `/api/reservations/<id>/check-out/` | POST | Check out a guest |

### 5.4.2. Housekeeping Actions

| Endpoint | HTTP Method | Description |
|---|---|---|
| `/api/housekeeping/<id>/start/` | POST | Start a housekeeping task |
| `/api/housekeeping/<id>/complete/` | POST | Complete a housekeeping task |
| `/api/housekeeping/<id>/checklist/` | POST | Add an item to a checklist |
| `/api/housekeeping/<id>/checklist/<item_id>/complete/` | POST | Complete a checklist item |

A housekeeping task can be completed only after all checklist items have been completed.

### 5.4.3. Maintenance Actions

| Endpoint | HTTP Method | Description |
|---|---|---|
| `/api/maintenance/<id>/start/` | POST | Start working on a maintenance ticket |
| `/api/maintenance/<id>/resolve/` | POST | Resolve a maintenance ticket |
| `/api/maintenance/<id>/close/` | POST | Close a maintenance ticket |

The `close` action is available to managers. Maintenance employees are only allowed to view, start, and resolve their assigned tickets.

### 5.4.4. Guest Request Actions

| Endpoint | HTTP Method | Description |
|---|---|---|
| `/api/guest-requests/<id>/start/` | POST | Start handling a guest request |
| `/api/guest-requests/<id>/complete/` | POST | Complete a guest request |
| `/api/guest-requests/<id>/cancel/` | POST | Cancel a guest request |

### 5.4.5. Notification Actions

| Endpoint | HTTP Method | Description |
|---|---|---|
| `/api/notifications/<id>/mark_as_read/` | POST | Mark one notification as read |
| `/api/notifications/mark_all_as_read/` | POST | Mark all of the user's notifications as read |
| `/api/notifications/unread_count/` | GET | Retrieve the number of unread notifications |

Users can access only notifications associated with their own accounts.

### 5.4.6. Employee and Task Actions

| Endpoint | HTTP Method | Description |
|---|---|---|
| `/api/employees/<id>/toggle_status/` | POST | Activate or deactivate an employee |
| `/api/tasks/<id>/complete/` | POST | Complete a task |

Changing an employee's active status is restricted to managers.

In the Tasks module, status changes and task completion are controlled according to the user's role, task assignment, and current task status.

### 5.4.7. Purchase Request Actions

| Endpoint | HTTP Method | Description |
|---|---|---|
| `/api/purchases/<id>/approve/` | POST | Approve a purchase request |
| `/api/purchases/<id>/reject/` | POST | Reject a purchase request |
| `/api/purchases/<id>/complete/` | POST | Complete a purchase request |

All three management actions are restricted to the `MANAGER` role.

Inventory staff can view and create purchase requests, but cannot approve, reject, or complete them.

Deleting purchase requests is also blocked in the backend to preserve purchase records.

### 5.4.8. Review Actions

| Endpoint | HTTP Method | Description |
|---|---|---|
| `/api/reviews/<id>/reply/` | POST | Submit a staff reply to a review |
| `/api/reviews/<id>/create_task/` | POST | Create a task from a review |

These operations are available within the permission scope of managers and reception staff.

### 5.4.9. Preventive Maintenance Actions

| Endpoint | HTTP Method | Description |
|---|---|---|
| `/api/preventive-maintenance-plans/upcoming/` | GET | Retrieve upcoming maintenance plans |
| `/api/preventive-maintenance-plans/overdue/` | GET | Retrieve overdue maintenance plans |
| `/api/preventive-maintenance-plans/<id>/record-service/` | POST | Record a completed service |

## 5.5. API Authentication and Authorization

Most management APIs require authentication.

The default authentication method in Django REST Framework is `JWTAuthentication`, and the default permission is `IsAuthenticated` for endpoints that do not define a custom permission.

However, some ViewSets define specific permission classes, while other endpoints are explicitly configured for public access.

### 5.5.1. Main Resource Access Summary

| Resource | Main Roles and Restrictions |
|---|---|
| Rooms | All staff roles can view rooms; modification is restricted to Manager and Reception. |
| Public Rooms | Public read-only access |
| Guests | Manager and Reception |
| Reservations | Manager and Reception |
| Housekeeping | Manager and Housekeeping; housekeeping access is restricted to related tasks and requests. |
| Maintenance | Managers have management access; maintenance employees can view, start, and resolve their assigned tickets. |
| Guest Requests | Access depends on role, request type, and assignment. |
| Inventory Items | Manager and Inventory for viewing; modifications are restricted to management. |
| Stock Movements | Manager and Inventory, with operations limited to creation, listing, and retrieval. |
| Foods | Manager and Inventory; read-only |
| Food Items | Manager and Inventory; read-only |
| Food Stocks | Manager and Inventory; Inventory staff can view and create records. |
| Food Stock Movements | Manager and Inventory; Inventory operations are restricted. |
| Employees | Manager only |
| Employee Activation | Public endpoint with request throttling |
| Tasks | Manager, Reception, and employees according to task creation and assignment |
| Purchasing | Manager and Inventory; approval, rejection, and completion are restricted to Manager. |
| Expenses | Manager only |
| Reviews | Manager and Reception for management; public submission uses a separate endpoint. |
| Notifications | Authenticated users, limited to their own notifications |
| Assets | Manager and Maintenance, subject to operation-specific restrictions |
| Asset History | Manager and Maintenance; read-only |
| Preventive Maintenance Plans | Manager and Maintenance, with action-specific restrictions |
| Preventive Maintenance Records | Access depends on the permissions defined in the ViewSet |
| Timeline | Manager only |
| Users | User management is restricted to Manager; current-user profile and password operations are available to authenticated users. |
| Maintenance Skills | Authenticated users |
| Task Assignees | Manager and Reception |

This table summarizes the main permissions visible in the source code. Each operation must still be reviewed for its Permission Class, record-level restrictions, and ViewSet logic.

### 5.5.2. Maintenance Employee Restrictions

According to `MaintenanceTicketPermission`, users with the `MAINTENANCE` role are allowed to execute only the following actions:

- `list`
- `retrieve`
- `start`
- `resolve`

Therefore, although the `close` action is defined, maintenance employees are not authorized to execute it.

Their queryset is also restricted to tickets assigned to the current employee.

### 5.5.3. Housekeeping Access Restrictions

Housekeeping employees can access only guest requests related to housekeeping activities and the supply of amenities.

Requests assigned to the employee and unassigned requests are included in their accessible queryset.

A housekeeping employee can start an unassigned request. When this happens, the request is assigned to that employee.

In the Housekeeping module, employee access is also limited to assigned and unassigned tasks. Starting an unassigned task automatically assigns it to the employee who starts it.

A housekeeping task can only be completed after all checklist items have been completed.

### 5.5.4. General Task Access Restrictions

In the Tasks module:

- Managers can access all tasks.
- Reception staff can view only tasks they created.
- Other employees can view only tasks assigned to them.
- Only managers and reception staff can create new tasks.
- Non-manager employees can update task status only within the allowed status transitions.
- Only managers can delete tasks.
- Completed tasks cannot be edited or deleted.

### 5.5.5. Public Guest Endpoints

The backend provides two main public endpoints for guest interaction.

**Guest request submission:**

`POST /api/public-guest-requests/`

Main request fields:

| Field | Description |
|---|---|
| `room_id` | Room identifier |
| `request_type` | Request type |
| `description` | Request description |

The backend checks that the room exists and has an active reservation. If successful, the response includes the request ID and tracking code.

**Guest request tracking:**

`GET /api/public-guest-requests/track/<tracking_code>/`

This endpoint retrieves the request status using the tracking code.

**Guest review submission:**

`POST /api/public-reviews/submit/`

Main request fields:

| Field | Description |
|---|---|
| `room_id` | Room identifier |
| `rating` | Submitted rating |
| `comment` | Review text; optional |

The backend checks that the room has an active reservation and that a review has not already been submitted for that reservation.

**Limitation:** These APIs are public, but the complete guest-facing interface and room-specific QR Code workflow have not been implemented in the reviewed source. The presence of `room_id` in a request does not mean that a dedicated QR Code token is validated.

## 5.6. Error Handling

The frontend processes unsuccessful HTTP responses through the `apiFetch` function.

For JSON responses, fields such as `detail` and `message`, along with selected validation fields, are examined to extract an appropriate error message.

Important API error categories include:

- **401 Unauthorized:** Authentication failure or invalid access credentials.
- **403 Forbidden:** Insufficient permission to perform an operation.
- **404 Not Found:** Requested resource does not exist.
- **400 Bad Request:** Invalid input data or invalid operation conditions.
- **409 Conflict:** A conflict in the current data state, where explicitly returned by an action.
- **5xx Server Errors:** Server-side failures.

These are general HTTP response categories. The exact responses for each endpoint must be verified through source review and practical testing.

The frontend converts errors into messages suitable for display in the user interface. Some errors are also handled through the global error-handling system.

## 5.7. Documentation Scope and Limitations

This document covers the routes, standard methods, and main custom actions identified in the current source code. It is not yet a complete OpenAPI contract.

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

This document serves as an initial reference for the API routes and actions found in the reviewed source code. Completing request and response schemas, practical examples, and full permission testing remains part of the next documentation stage.

---

**Document version:** 1.1

**Document type:** API Reference

**Project:** Hotel Management System