# 5. Initial API Reference

## 5.1. Base and Authentication

| Route | Known Method | Description |
|---|---|---|
| `/api/token/` | `POST` | Obtain JWT tokens using login credentials |
| `/api/token/refresh/` | `POST` | Obtain a refreshed access token using a refresh token |
| `/api/dashboard/` | `GET` | Retrieve dashboard data |

Most endpoints are registered using Django REST Framework's `DefaultRouter`. List and detail routes generally follow these patterns:

- `/api/<resource>/`
- `/api/<resource>/<id>/`

These patterns do not, by themselves, establish the exact methods, permissions, or behavior supported by an endpoint. Those details must be confirmed by reviewing the URL configuration, ViewSets, serializers, and permission settings.

## 5.2. Main API Resources

The following table provides a high-level index of the routes identified for the project. Routes and custom actions should be checked against the current source code before this document is treated as final.

| Resource | Base or Known Route | Custom Action or Note |
|---|---|---|
| Rooms | `/api/rooms/` | Room information and status |
| Public rooms | `/api/public-rooms/` | Separate public resource |
| Guests | `/api/guests/` | Guest records |
| Reservations | `/api/reservations/` | `confirm`, `cancel`, `check-in`, `check-out` |
| Housekeeping | `/api/housekeeping/` | `start`, `complete`, and other actions defined in the ViewSet |
| Maintenance | `/api/maintenance/` | `start`, `resolve`, `close` |
| Inventory items | `/api/inventory-items/` | Inventory item records |
| Stock movements | `/api/stock-movements/` | Inventory stock movements |
| Foods | `/api/foods/` | Food catalogue |
| Food items | `/api/food-items/` | Food item records |
| Food stocks | `/api/food-stocks/` | Food stock records |
| Food stock movements | `/api/food-stock-movements/` | Food inventory movements |
| Guest requests | `/api/guest-requests/` | `start`, `complete`, `cancel` |
| Notifications | `/api/notifications/` | Actions related to reading or managing notifications |
| Employees | `/api/employees/` | Employee records |
| Account activation | `/api/activate-account/` | Account activation endpoint |
| Tasks | `/api/tasks/` | Task completion action in the ViewSet |
| Purchases | `/api/purchases/` | `approve`, `reject`, `complete` |
| Expenses | `/api/expenses/` | Expense records and related categories |
| Reviews | `/api/reviews/` | Guest reviews and staff replies |
| Public reviews | `/api/public-reviews/` | Separate public resource |
| Timeline | `/api/timeline/` | Operational timeline events |
| Assets | `/api/assets/` | Asset records and statuses |
| Asset history | `/api/asset-history/` | Asset history records |
| Users | `/api/users/` | User records |
| User maintenance skills | `/api/users/maintenance-skills/` | Maintenance skill information |
| Task assignees | `/api/users/task-assignees/` | Information related to task assignment |

**Important:** The presence of a route in this table does not mean that it is publicly accessible or that every operation is permitted. Authentication and authorization requirements must be verified for each endpoint.

## 5.3. Error Handling

The frontend processes unsuccessful HTTP responses and prepares errors for display to the user. For JSON error payloads, fields such as `detail` and `message`, along with selected validation fields, may be used to extract an error message.

The exact error format and status codes for each endpoint must be confirmed through runtime responses or tests. Authentication errors, permission errors, validation errors, and server-side errors should be distinguished during verification.

## 5.4. Scope and Limitations

This document is an initial, high-level API route index. It is not a complete OpenAPI specification or a fully verified API contract.

To complete the reference for each endpoint, the following information must be extracted and reviewed:

1. Exact route and supported HTTP methods
2. Path parameters, query parameters, and request parameters
3. Required request fields and request schema
4. Successful response schema and error response structure
5. Possible HTTP status codes
6. Authentication requirements and applicable permissions
7. Role-based restrictions and resource-access rules
8. Custom actions and their effects on resource state

Until this review is complete, the listed routes and actions should be treated as preliminary documentation rather than a fully verified API contract.