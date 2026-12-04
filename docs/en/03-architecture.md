# 3. System Architecture and Technologies

## 3.1 Architecture Overview

The Hotel Management System consists of two main components:

1. **Frontend:** The web user interface, responsible for displaying pages, receiving user input, and sending requests to the Backend.
2. **Backend:** The server-side component, responsible for business logic, data validation, authentication, authorization, and database communication.

Communication between these components takes place through APIs. The Backend uses Django REST Framework to process requests and provide the data required by the Frontend.

The overall architecture follows this workflow:

- Users interact with the Frontend through a web browser.
- The Frontend sends requests to the Backend API.
- The Backend receives and validates each request.
- When necessary, the Backend communicates with the database through the Django ORM.
- The processing result is returned to the Frontend through an API response.

The system also provides a separate guest-facing workflow through room-specific QR Codes. This workflow uses public API endpoints, but requests and access conditions are validated on the server side.

The user interface supports Persian and English, with the layout direction adjusted according to the selected language.

## 3.2 Technologies Used

| Layer                          | Technology            | Version or Description                      |
| ------------------------------ | --------------------- | ------------------------------------------- |
| Frontend framework             | Next.js               | 16.3.6                                      |
| UI library                     | React                 | 19.2.8                                      |
| Frontend language              | TypeScript            | Major version 5                             |
| Frontend routing               | Next.js App Router    | `src/app/` structure                        |
| Backend framework              | Django                | 5.2.17 in the reviewed environment          |
| API framework                  | Django REST Framework | 3.18.1 in the reviewed environment          |
| Authentication                 | Simple JWT            | 5.5.1 in the reviewed environment           |
| Database                       | PostgreSQL            | Main configured database                    |
| API communication              | Fetch API             | Through the `apiFetch` function             |
| JWT decoding in Frontend       | jwt-decode            | Version 4                                   |
| QR Code generation and display | qrcode.react          | 4.2.0; used in the room-specific QR feature |

The Backend versions listed above refer to the installed versions in the reviewed environment. Exact dependency versions available in other environments should be determined from the project's dependency files.

## 3.3 Backend Architecture

The Backend is developed using Django and Django REST Framework. Its structure is organized into separate Django applications.

Each application is responsible for a specific area of hotel management.

The main Backend applications include:

- `users`: User management, authentication, and permissions
- `rooms`: Room management
- `guests`: Guest information management
- `reservations`: Reservation management
- `housekeeping`: Housekeeping operations
- `maintenance`: Maintenance requests and tickets
- `assets`: Hotel asset management
- `inventory`: Inventory management
- `purchasing`: Purchase request management
- `expenses`: Expense management
- `employees`: Employee management
- `tasks`: Task management
- `guest_requests`: Guest request management
- `reviews`: Reviews and ratings
- `notifications`: Notification management
- `food_expiry`: Food expiration management
- `hotel_timeline`: System event records

The main components of each Django application include:

- **Models:** Define entities, fields, and data structures.
- **Serializers:** Convert data into API-compatible formats and validate input.
- **Views and ViewSets:** Process requests and execute operations.
- **URLs:** Define API routes.
- **Permissions:** Determine which users can access specific data and operations.

The main application routes are defined in `config/urls.py`. Most application API routes are included under the `/api/` prefix.

The Backend also includes management commands for operational tasks. For example, the `check_food_expiry` command can be used to check food expiration dates. Automatic execution of this command requires a scheduling mechanism to be configured in the deployment environment.

## 3.4 Frontend Architecture

The Frontend is developed using Next.js and React, with TypeScript used for implementation.

The project uses the Next.js App Router. Main application pages are located in `src/app/`, while dashboard-related pages are organized under the `(dashboard)` route group.

Important Frontend components include:

- `src/app/`: Application pages and routes
- `src/components/`: Reusable UI components
- `src/auth/`: Authentication-related functions
- `src/lib/`: Utility functions and API communication
- `src/components/Sidebar.tsx`: Sidebar navigation and access to system sections
- `src/components/AuthGuard.tsx`: Initial authentication checks and token refresh handling for protected pages
- `src/components/GlobalErrorProvider.tsx`: Global Frontend error handling

The Frontend also includes components and modules for bilingual presentation, localized content, and language-dependent layout direction.

### 3.4.1 API Communication

The main Frontend API communication function is `apiFetch`, implemented in `src/lib/api.ts`.

Its responsibilities include:

1. Building request URLs using the API base URL.
2. Adding the `Content-Type: application/json` header to requests with a body when necessary.
3. Reading the access token from `localStorage`.
4. Adding the `Authorization: Bearer` header when an access token is available.
5. Sending requests using the Fetch API.
6. Attempting to obtain a new access token through the refresh endpoint when a 401 response is received and a refresh token is available.
7. Coordinating concurrent refresh attempts through a shared refresh request.
8. Retrying the original request after a successful token refresh.
9. Clearing stored authentication tokens if the refresh process fails, preventing subsequent requests from using invalid authentication credentials.
10. Processing API errors and converting them into messages that can be handled by the Frontend.
11. Handling responses with no content, including HTTP 204 responses.

The API base URL is read from the `NEXT_PUBLIC_API_URL` environment variable. If it is not configured, the Frontend uses the current browser hostname with port 8000 and the `/api` prefix.

### 3.4.2 Bilingual Interface and Localization

The Frontend supports Persian and English.

The localization structure is responsible for displaying interface text and adjusting the layout according to the selected language. It uses language-related components and utilities, including `LanguageProvider`.

The main considerations include:

- Supporting Persian and English interface text.
- Adjusting layout direction according to the selected language.
- Using right-to-left (RTL) layout for Persian.
- Using left-to-right (LTR) layout for English.
- Supporting localized date and number presentation in the implemented sections.
- Maintaining consistency of the selected language across relevant interface sections.

Localization is managed in the Frontend and is not treated as a separate Backend authentication mechanism.

### 3.4.3 Room Availability Calendar

The Frontend includes a room availability calendar component for presenting room-related availability information.

This calendar is part of the room management functionality and works alongside the Backend's room, reservation, and maintenance data.

The related component is:

- `RoomAvailabilityCalendar.tsx`

The purpose of this feature is to help users review room availability across different time periods. The displayed information should be interpreted according to the system's reservation, room-status, and maintenance rules.

The calendar does not replace server-side validation when creating or modifying reservations. The Backend remains responsible for validating these operations.

## 3.5 Authentication and Authorization

The system uses JSON Web Token (JWT) authentication through Simple JWT.

The system defines five main staff roles:

- `MANAGER`
- `RECEPTION`
- `HOUSEKEEPING`
- `MAINTENANCE`
- `INVENTORY`

### 3.5.1 Authentication Process

The general login process follows these steps:

1. The user enters a username and password.
2. The Frontend sends an authentication request to `/api/token/`.
3. The Backend validates the submitted credentials.
4. If authentication succeeds, JWT tokens are returned in the response.
5. The Frontend stores the access and refresh tokens in `localStorage`.
6. Protected API requests are sent with the access token.
7. If the access token expires, the Frontend can use `/api/token/refresh/` to obtain a new access token.
8. After a successful refresh, the original failed request is retried.

The current JWT configuration includes the following settings:

- The Access Token lifetime is 15 minutes.
- The Refresh Token lifetime is one day.
- Refresh token rotation is enabled.
- After a successful rotation, the previous refresh token is added to the blacklist.
- `CHECK_REVOKE_TOKEN` is enabled so that tokens issued before a password change can be recognized as invalid when the user's password hash changes.

In addition, outstanding refresh tokens belonging to the user are invalidated when the password is changed. Previously issued access tokens are also subject to invalidation through the password-revocation check.

During logout, the Frontend removes the stored authentication tokens and sends a logout request to the Backend to invalidate the refresh token.

### 3.5.2 Backend Authentication Configuration

The Django REST Framework configuration includes:

- `JWTAuthentication` as the default authentication method.
- `IsAuthenticated` as the default permission for endpoints that do not define a custom permission.
- Request throttling for authenticated and anonymous users.

However, individual endpoints may define custom permissions or allow public access. Therefore, access rules must be reviewed separately for each API endpoint.

### 3.5.3 Role-Based Authorization

Access control is implemented at two levels:

- **Frontend:** Controls the visibility of pages, menus, and features according to the user's role.
- **Backend:** Enforces the actual permissions required to perform operations and access data.

Important restrictions include:

- Housekeeping staff can access tasks and activities related to their responsibilities. Room information is available to them, but they cannot manually change the operational status of rooms.
- Housekeeping duties are managed within the Housekeeping section rather than through an independent Tasks menu for this role.
- Maintenance staff can access only their assigned maintenance tickets.
- Maintenance staff can view, start, and resolve their assigned tickets.
- Maintenance staff cannot create, edit, delete, or finally close maintenance tickets.
- Final closure of maintenance tickets with the `CLOSED` status is restricted to the Manager.
- The Manager has broader administrative access to the system.

Hiding menus or buttons in the Frontend is not sufficient for access control. The Backend must also validate the permissions required for each operation.

### 3.5.4 Guest Access and QR Code

Guests do not have independent accounts in the staff authentication system or a staff dashboard. However, the system provides a separate guest workflow based on room-specific QR Codes.

The workflow includes the following features:

- Each room has its own QR Code.
- The QR Code is associated with its corresponding room and a signed token that can be validated by the Backend.
- Deactivating a room changes its internal security nonce and invalidates its previously issued QR Code token.
- Previously issued QR Codes cannot be used to access guest features for inactive rooms.
- Guests can scan the room's QR Code and access the guest interface without creating staff accounts.

Guest service requests are subject to the following conditions:

1. The room must be active.
2. The QR token must be valid and belong to the corresponding room.
3. Exactly one active stay must exist for the room.

When these conditions are met, guests can submit service requests. Each submitted request receives a tracking code. Its status can be tracked publicly while the associated stay remains active. Previously submitted requests are preserved as operational records.

Review submission through the guest interface has additional restrictions:

- The room must be active.
- The QR token must be valid.
- Exactly one active stay must exist with the `CHECKED_IN` status.
- The review must be submitted within the valid stay dates.
- The rating must be between 1 and 5.
- Only one review can be submitted for each reservation.

The related public Backend endpoints include:

- `/api/public-guest-requests/`
- `/api/public-guest-requests/track/<tracking_code>/`
- `/api/public-reviews/submit/`

These endpoints can be accessed without staff authentication, but public access does not mean unrestricted access. The Backend validates the QR token, room status, and applicable stay conditions.

Although the guest interface and related APIs have been implemented, complete manual end-to-end testing—from scanning the QR Code through submitting and tracking a request and submitting a review—and recording the corresponding evidence remain outstanding. Partial manual evidence is available, but it does not replace comprehensive end-to-end testing.

## 3.6 Database Configuration

The main database configured in the Backend is PostgreSQL.

The reviewed development configuration contains the following settings:

| Setting         | Value                   |
| --------------- | ----------------------- |
| Database engine | PostgreSQL              |
| Database name   | `hotel_management`      |
| Username        | `postgres`              |
| Host            | `localhost`             |
| Port            | `5432`                  |
| Password        | Read from `DB_PASSWORD` |

The Backend communicates with the database through the Django ORM.

A file named `db.sqlite3` was also found in the supplied project archive. However, the reviewed Backend settings specify PostgreSQL. The presence of this file alone does not indicate that SQLite is used by the current application configuration. Its purpose and whether it is an old or test database should be determined before final distribution.

## 3.7 Environment Variables

The project configuration uses environment variables to manage application settings.

| Variable               | Purpose                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------- |
| `SECRET_KEY`           | Django secret key; the application raises an error if it is missing.                  |
| `DEBUG`                | Controls Django debug mode; the default value in the application settings is `False`. |
| `DB_PASSWORD`          | PostgreSQL database password                                                          |
| `ALLOWED_HOSTS`        | Defines the hosts allowed by Django                                                   |
| `CORS_ALLOWED_ORIGINS` | Defines the origins allowed to make cross-origin requests                             |
| `NEXT_PUBLIC_API_URL`  | Defines the Frontend API base URL                                                     |

A Backend sample configuration file named `.env.example` is included in the project. It is intended for development setup and may contain values such as `DEBUG=True`. Therefore, its values must be reviewed before use in a production environment.

Sensitive values must be stored outside the source code and must not be committed to a public repository.

In Next.js, variables prefixed with `NEXT_PUBLIC_` may be exposed to browser-side code. Therefore, passwords and confidential keys must not be stored in these variables.

## 3.8 Architectural Security Considerations

In the current implementation, authentication tokens are stored in `localStorage`. This approach should be considered during the security review because JavaScript running on the same origin may be able to access the stored values.

The following items should be evaluated during the final security review:

- Cross-site scripting (XSS) risks and appropriate mitigation measures.
- Prevention of authentication token and sensitive information exposure.
- Application behavior when tokens expire or become invalid.
- Refresh token rotation and refresh request handling.
- Correct logout behavior and prevention of unauthorized access to protected pages.
- Server-side permission enforcement for all user roles.
- Security of public API endpoints.
- Validation of the signed QR Code token and the association between guest requests and their corresponding rooms.
- Access restrictions and protection against invalid use of the public guest workflow.

The Frontend `AuthGuard` manages access to protected pages. If an access token is unavailable but a refresh token exists, it can attempt to refresh the access token. If authentication cannot be restored, the user is redirected to the login page.

However, Frontend checks alone do not prove that a token is valid or that a user is authorized to perform an operation. Final authentication and authorization checks are performed by the Backend.

## 3.9 Architecture and Design Diagrams

The following diagrams are required to complete the system design documentation:

- **System Architecture Diagram:** Shows the communication between the Frontend, Backend, and database.
- **Use Case Diagram:** Shows how different user roles interact with the system, including the guest workflow.
- **Entity Relationship Diagram (ERD):** Represents database entities and their relationships.
- **Sequence Diagrams:** Describe the sequence of interactions in important workflows, such as login, reservations, guest request submission, and request tracking.
- **Activity Diagrams:** Illustrate the steps and decisions within selected workflows.
- **Deployment Diagram:** Represents the runtime components and deployment environment.

These diagrams must be based on the final source code, database models, API routes, and verified system behavior. Preparing and inserting these diagrams remains an outstanding documentation task.

## 3.10 Conclusion

The Hotel Management System follows an architecture that separates the Frontend from the Backend and uses APIs for communication between them.

The Frontend is developed using Next.js, React, and TypeScript. The Backend is implemented using Django and Django REST Framework. PostgreSQL is the main configured database, and authentication is implemented using JWT through Simple JWT.

The Django application structure, role management, API communication, and Frontend page organization can be identified in the project source code.

The bilingual user interface, room availability calendar, and room-specific QR Code workflow are also included in the current project structure. In the guest workflow, token validity, room status, and stay conditions are checked by the Backend.

However, complete manual testing and evidence recording for the QR workflow, preparation of architecture diagrams, and final review of deployment and security settings remain outstanding. Successful automated tests and Frontend builds alone do not establish that all system workflows have been fully tested manually.

---

**Document Version:** 1.5

**Last Updated:** 2026-12-04

**Document Type:** System Architecture and Technologies

**Project:** Hotel Management System
