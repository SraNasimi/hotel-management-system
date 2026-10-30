# 5. Initial API Reference

## 5.1. Base and Authentication

| Route | HTTP Method | Description |
|---|---|---|
| `/api/token/` | `POST` | Obtain JWT tokens using login credentials |
| `/api/token/refresh/` | `POST` | Obtain a new access token using a refresh token |
| `/api/dashboard/` | `GET` | Retrieve dashboard data |

API authentication is based on JSON Web Tokens (JWT), using the Simple JWT package.

Most endpoints are registered using Django REST Framework's `DefaultRouter`. List and detail routes generally follow these patterns:

- `/api/<resource>/`
- `/api/<resource>/<id>/`

For ViewSets based on `ModelViewSet`, standard create, retrieve, update, partial update, and delete operations are provided through their corresponding HTTP methods. However, the permission to perform each operation depends on the applicable Permission Class and the logic implemented in the ViewSet.

These route patterns do not, by themselves, establish the exact HTTP methods, permissions, or behavior supported by every endpoint. Those details must be confirmed by reviewing the URL configuration, ViewSets, serializers, and relevant permission settings.

## 5.2. Main API Resources

The following table provides a high-level index of the routes identified in the project's URL configuration. Public endpoints and resources with custom actions are also included.

| Resource | Base or Known Route | Custom Action or Note |
|---|---|---|
| Rooms | `/api/rooms/` | Room information and status |
| Public rooms | `/api/public-rooms/` | Public room information |
| Guests | `/api/guests/` | Guest records |
| Reservations | `/api/reservations/` | `confirm`, `cancel`, `check-in`, `check-out` |
| Housekeeping | `/api/housekeeping/` | `start`, `complete`, `checklist`, checklist item completion |
| Maintenance | `/api/maintenance/` | `start`, `resolve`, `close` |
| Inventory items | `/api/inventory-items/` | Inventory item records |
| Stock movements | `/api/stock-movements/` | Inventory stock movements |
| Foods | `/api/foods/` | Food catalogue |
| Food items | `/api/food-items/` | Food item records |
| Food stocks | `/api/food-stocks/` | Food stock records |
| Food stock movements | `/api/food-stock-movements/` | Food inventory movements |
| Guest requests | `/api/guest-requests/` | `start`, `complete`, `cancel` |
| Public guest request submission | `/api/public-guest-requests/` | Public request submission |
| Public guest request tracking | `/api/public-guest-requests/track/<tracking_code>/` | Track a request using its tracking code |
| Notifications | `/api/notifications/` | `mark_as_read`, `mark_all_as_read`, `unread_count` |
| Employees | `/api/employees/` | Employee records and `toggle_status` |
| Account activation | `/api/activate-account/` | Account activation endpoint |
| Tasks | `/api/tasks/` | `complete` |
| Purchases | `/api/purchases/` | `approve`, `reject`, `complete` |
| Expenses | `/api/expenses/` | Expense records and related categories |
| Reviews | `/api/reviews/` | `reply`, `create_task` |
| Public reviews | `/api/public-reviews/` | Public review resource |
| Public review submission | `/api/public-reviews/submit/` | Public review submission |
| Timeline | `/api/timeline/` | Operational timeline events |
| Assets | `/api/assets/` | Asset records and statuses |
| Asset history | `/api/asset-history/` | Asset history records |
| Preventive maintenance plans | `/api/preventive-maintenance-plans/` | `upcoming`, `overdue`, `record-service` |
| Preventive maintenance records | `/api/preventive-maintenance-records/` | Preventive maintenance history |
| Users | `/api/users/` | User records |
| Maintenance skills | `/api/users/maintenance-skills/` | User maintenance skill information |
| Task assignees | `/api/users/task-assignees/` | Information related to task assignment |

### 5.2.1. Custom Actions and Known Methods

The following custom action routes and HTTP methods were identified from the ViewSet decorators and URL configuration.

| Resource | Action Route | HTTP Method |
|---|---|---|
| Reservations | `/api/reservations/<id>/confirm/` | `POST` |
| Reservations | `/api/reservations/<id>/cancel/` | `POST` |
| Reservations | `/api/reservations/<id>/check-in/` | `POST` |
| Reservations | `/api/reservations/<id>/check-out/` | `POST` |
| Housekeeping | `/api/housekeeping/<id>/start/` | `POST` |
| Housekeeping | `/api/housekeeping/<id>/complete/` | `POST` |
| Housekeeping | `/api/housekeeping/<id>/checklist/` | `POST` |
| Housekeeping | `/api/housekeeping/<id>/checklist/<item_id>/complete/` | `POST` |
| Maintenance | `/api/maintenance/<id>/start/` | `POST` |
| Maintenance | `/api/maintenance/<id>/resolve/` | `POST` |
| Maintenance | `/api/maintenance/<id>/close/` | `POST` |
| Guest requests | `/api/guest-requests/<id>/start/` | `POST` |
| Guest requests | `/api/guest-requests/<id>/complete/` | `POST` |
| Guest requests | `/api/guest-requests/<id>/cancel/` | `POST` |
| Notifications | `/api/notifications/<id>/mark_as_read/` | `POST` |
| Notifications | `/api/notifications/mark_all_as_read/` | `POST` |
| Notifications | `/api/notifications/unread_count/` | `GET` |
| Employees | `/api/employees/<id>/toggle_status/` | `POST` |
| Tasks | `/api/tasks/<id>/complete/` | `POST` |
| Purchases | `/api/purchases/<id>/approve/` | `POST` |
| Purchases | `/api/purchases/<id>/reject/` | `POST` |
| Purchases | `/api/purchases/<id>/complete/` | `POST` |
| Reviews | `/api/reviews/<id>/reply/` | `POST` |
| Reviews | `/api/reviews/<id>/create_task/` | `POST` |
| Preventive maintenance plans | `/api/preventive-maintenance-plans/upcoming/` | `GET` |
| Preventive maintenance plans | `/api/preventive-maintenance-plans/overdue/` | `GET` |
| Preventive maintenance plans | `/api/preventive-maintenance-plans/<id>/record-service/` | `POST` |

The routes and methods in this table are based on the current custom action definitions. Request parameters, response schemas, and status codes still require separate verification.

## 5.3. Authentication and Authorization

API access is controlled through authentication and role-based permissions. The main user roles defined in the project are:

- `MANAGER`
- `RECEPTION`
- `HOUSEKEEPING`
- `MAINTENANCE`
- `INVENTORY`

The following table summarizes access rules identified in the current backend implementation.

| Resource | Identified Access Rules |
|---|---|
| Rooms | All staff roles can view rooms. Only managers and reception staff can modify room records. |
| Guests | Manager and reception access |
| Reservations | Manager and reception access |
| Housekeeping | Managers and housekeeping employees, with housekeeping employees restricted by assignment and related task rules |
| Maintenance | Managers have management access. Maintenance employees can list and retrieve their assigned tickets and use the `start` and `resolve` actions. |
| Guest requests | Managers and reception staff have management access; housekeeping and maintenance access depends on request type and assignment rules. |
| Employees | Manager access |
| Expenses | Manager access |
| Timeline | Manager access |
| Notifications | Authenticated users can access notifications associated with their own accounts. |
| Reviews | Managers and reception staff have access to the management resource; public review submission uses a separate endpoint. |
| Tasks | Access is controlled by role and assignment-related rules. |
| Purchases | Manager and inventory access, subject to the implemented permissions |
| Assets | Manager and maintenance access, subject to the applicable Permission Class |
| Maintenance skills | Authenticated-user access, subject to the ViewSet's implementation |
| Task assignees | Access is controlled by the corresponding ViewSet permissions. |

This table is a summary of the permission logic identified in the source code. It does not replace a complete review of every operation, object-level permission, and serializer restriction.

### 5.3.1. Maintenance Action Restrictions

According to `MaintenanceTicketPermission`, users with the `MAINTENANCE` role are allowed to perform only the following ViewSet actions:

- `list`
- `retrieve`
- `start`
- `resolve`

Although the `close` action is defined in `MaintenanceTicketViewSet`, users with the `MAINTENANCE` role are not authorized to execute it. The action is available to managers.

In addition, the maintenance employee's queryset is restricted to tickets assigned to that employee.

### 5.3.2. Housekeeping Access Restrictions

Users with the `HOUSEKEEPING` role have access to guest requests related to housekeeping and supplying amenities.

Their guest request queryset includes requests assigned to them and unassigned requests. A housekeeping employee can start an unassigned request, and the request is automatically assigned to that employee.

The housekeeping task queryset also includes tasks assigned to the current employee and unassigned tasks. When a housekeeping employee starts an unassigned task, it is automatically assigned to that employee.

Housekeeping employees can complete their assigned tasks only after all checklist items have been completed. Checklist item completion is also restricted by task assignment.

### 5.3.3. Public Guest Access

The backend provides a public endpoint for guest request submission:

`/api/public-guest-requests/`

This endpoint does not require staff authentication. It accepts information such as `room_id`, request type, and description. The backend checks that the room exists and that it has an active reservation.

Request tracking is provided through:

`/api/public-guest-requests/track/<tracking_code>/`

This endpoint retrieves request information using the tracking code, subject to the active-stay checks implemented in the backend.

**Important limitation:** The reviewed implementation checks the room and active reservation, but does not show validation of a dedicated QR Code token. Therefore, this endpoint should not be described as providing authentication through a room-specific QR Code.

## 5.4. Error Handling

The frontend processes unsuccessful HTTP responses and prepares error information for display to the user.

For JSON error payloads, fields such as `detail` and `message`, along with selected validation fields, may be used to extract an appropriate error message.

The exact error format and status codes for each endpoint must be confirmed through runtime responses or tests.

During verification, the following error categories should be distinguished:

- Authentication errors
- Permission and authorization errors
- Input validation errors
- Resource-not-found errors
- Server-side errors

## 5.5. Scope and Limitations

This document is an initial, high-level API route reference. It is not a complete OpenAPI specification or a fully verified API contract.

To complete the reference for each endpoint, the following information must be extracted and reviewed:

1. Exact route and supported HTTP methods
2. Path parameters, query parameters, and request parameters
3. Required request fields and request schema
4. Successful response schema and error response structure
5. Possible HTTP status codes
6. Authentication requirements and applicable permissions
7. Role-based restrictions and resource-access rules
8. Custom actions and their effects on resource state
9. Restrictions on access to resources assigned to individual users

Until this review is complete, the listed routes and actions should be treated as preliminary documentation rather than a fully verified API contract.

**Document status:** Initial API route reference prepared using the current URL configuration, ViewSets, and Permission Classes. Detailed request and response schemas, status codes, and final permission verification remain subject to further source-code review and testing.