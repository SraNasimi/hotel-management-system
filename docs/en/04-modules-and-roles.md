# 4. Modules and User Roles

## 4.1 Introduction

The Hotel Management System is organized into Django backend applications and frontend pages. Each backend application is responsible for a specific operational area, while user roles determine which workflows and resources users are permitted to access.

The module descriptions below are based on the project structure and the responsibilities indicated by the available models and routes. Actual behavior and permissions must be confirmed through source-code review and testing.

## 4.2 Backend Modules

| Django App | Main Responsibility |
|---|---|
| `users` | User accounts, role definitions, maintenance skills, and task assignees |
| `rooms` | Room information and room status |
| `guests` | Guest records |
| `reservations` | Reservations, reservation statuses, check-in, and check-out |
| `housekeeping` | Housekeeping tasks and checklist items |
| `maintenance` | Maintenance tickets and maintenance-related actions |
| `inventory` | Inventory items and stock movements |
| `food_expiry` | Food catalogue, dated food stock, and stock movements |
| `guest_requests` | Requests submitted by guests |
| `notifications` | User notifications |
| `employees` | Employee profiles and account activation |
| `tasks` | General tasks, priorities, statuses, and assignments |
| `purchasing` | Purchase requests and approval, rejection, and completion workflows |
| `expenses` | Expense records and expense categories |
| `reviews` | Guest reviews and staff replies |
| `hotel_timeline` | Operational timeline events |
| `assets` | Assets, asset statuses, and asset history |

## 4.3 User Roles

The user model defines the following application roles:

| Technical Role | General Responsibility |
|---|---|
| `MANAGER` | Management workflows and broader operational oversight |
| `RECEPTION` | Guest-related and reservation workflows within assigned permissions |
| `HOUSEKEEPING` | Housekeeping tasks and related permitted guest requests |
| `MAINTENANCE` | Maintenance tickets and permitted asset-related workflows |
| `INVENTORY` | Inventory, purchasing, and related permitted workflows |

These descriptions summarize the intended responsibilities of each role. They do not independently establish permission to perform every operation within the corresponding module.

## 4.4 Frontend Pages

The frontend source includes pages or workflows for the following areas:

- Login and account activation
- Dashboard and profile
- Rooms and room details
- Guests and reservations
- Housekeeping and guest requests
- Maintenance and assets
- Inventory and purchasing
- Expenses and employees
- General tasks and reviews
- Notifications and operational timeline

The pages presented to a user may vary according to their role and the frontend's access-control logic.

## 4.5 Access Control Principles

Access control should be evaluated at both the frontend and backend levels:

1. **Frontend navigation:** Menu items and pages may be filtered according to the user's role.
2. **Backend authorization:** API permissions determine whether a user can retrieve, create, update, or delete resources and perform specific actions.
3. **Public endpoints:** Some endpoints may be accessible without an authenticated user, depending on their configured permissions.
4. **Action-level restrictions:** Permissions for individual operations may differ within the same module. Access to a list, for example, does not necessarily imply permission to create, update, or delete records.

Hiding a menu item in the frontend is not a substitute for enforcing permissions on the backend.

## 4.6 Access Matrix Verification

The frontend filters navigation items by role, while backend permissions are configured at the API level and may vary between ViewSets and individual actions. Therefore, the final role-by-operation access matrix must be completed only after reviewing the relevant backend permission classes, ViewSets, and custom actions, and executing permission tests.

The verification process should cover:

- Access to each module and its API endpoints by role
- List and detail retrieval permissions
- Create, update, and delete permissions
- Custom actions, such as approval, resolution, or completion
- Unauthenticated access to public endpoints
- Attempts to access resources outside a user's permitted scope

The module list and role descriptions in this document are an architectural overview, not a guarantee that every workflow or permission has been verified end to end.

## 4.7 Conclusion

The system separates hotel operations into dedicated backend modules and provides role-based access through the frontend and backend. Completing the access matrix and recording the results of permission tests are necessary steps before treating the role definitions as fully verified system behavior.

**Document status:** Structural overview; detailed permission verification remains subject to source-code review and testing.