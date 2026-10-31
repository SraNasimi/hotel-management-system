# 3. System Architecture and Technologies

## 3.1 Architecture Overview

The Hotel Management System consists of two main components:

1. **Frontend:** The web user interface, responsible for displaying pages, receiving user input, and sending requests to the backend.
2. **Backend:** The server-side component, responsible for business logic, data validation, authentication, authorization, and database communication.

Communication between these components takes place through APIs. The backend uses Django REST Framework to process requests and provide the data required by the frontend.

The overall architecture follows this workflow:

- Users interact with the frontend through a web browser.
- The frontend sends requests to the backend API.
- The backend receives and validates each request.
- When necessary, the backend communicates with the database through the Django ORM.
- The processing result is returned to the frontend through an API response.

## 3.2 Technologies Used

| Layer | Technology | Version or Description |
|---|---|---|
| Frontend framework | Next.js | 16.3.6 |
| UI library | React | 19.2.8 |
| Frontend language | TypeScript | Major version 5 |
| Frontend routing | Next.js App Router | `src/app/` structure |
| Backend framework | Django | 5.2.17 in the reviewed environment |
| API framework | Django REST Framework | 3.18.1 in the reviewed environment |
| Authentication | Simple JWT | 5.5.1 in the reviewed environment |
| Database | PostgreSQL | Main configured database |
| API communication | Fetch API | Through the `apiFetch` function |
| JWT decoding in frontend | jwt-decode | Version 4 |
| QR Code library | qrcode.react | Version 4.2.0 listed as a dependency; the complete guest workflow is not implemented |

The backend versions listed above refer to the installed versions in the reviewed environment. They do not necessarily mean that every dependency version is pinned in the project's dependency files.

## 3.3 Backend Architecture

The backend is developed using Django and Django REST Framework. Its structure is organized into separate Django applications.

Each application is responsible for a specific area of hotel management.

The main backend applications include:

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

## 3.4 Frontend Architecture

The frontend is developed using Next.js and React, with TypeScript used for implementation.

The project uses the Next.js App Router. Main application pages are located in `src/app/`, while dashboard-related pages are organized under the `(dashboard)` route group.

Important frontend components include:

- `src/app/`: Application pages and routes
- `src/components/`: Reusable UI components
- `src/auth/`: Authentication-related functions
- `src/lib/`: Utility functions and API communication
- `src/components/Sidebar.tsx`: Sidebar navigation and access to system sections
- `src/components/AuthGuard.tsx`: Initial authentication check for protected pages
- `src/components/GlobalErrorProvider.tsx`: Global frontend error handling

### 3.4.1 API Communication

The main frontend API communication function is `apiFetch`, implemented in `src/lib/api.ts`.

Its responsibilities include:

1. Building request URLs using the API base URL.
2. Adding the `Content-Type: application/json` header to requests with a body when necessary.
3. Reading the access token from `localStorage`.
4. Adding the `Authorization: Bearer` header when an access token is available.
5. Sending requests using the Fetch API.
6. Attempting to obtain a new access token through the refresh endpoint when a 401 response is received and a refresh token is available.
7. Retrying the original request after a successful token refresh.
8. Processing API errors and converting them into messages that can be handled by the frontend.
9. Handling responses with no content and a 204 status code.

The API base URL is read from the `NEXT_PUBLIC_API_URL` environment variable. If it is not configured, the frontend uses the current browser hostname with port 8000 and the `/api` prefix.

## 3.5 Authentication and Authorization

The system uses JSON Web Token (JWT) authentication through Simple JWT.

The system defines five main user roles:

- `MANAGER`
- `RECEPTION`
- `HOUSEKEEPING`
- `MAINTENANCE`
- `INVENTORY`

### 3.5.1 Authentication Process

The general login process follows these steps:

1. The user enters a username and password.
2. The frontend sends an authentication request to `/api/token/`.
3. The backend validates the submitted credentials.
4. If authentication succeeds, JWT tokens are returned in the response.
5. The frontend stores the access and refresh tokens in `localStorage`.
6. Protected API requests are sent with the access token.
7. If the access token expires, the frontend can use `/api/token/refresh/` to obtain a new access token.

During logout, the stored authentication tokens are removed from the browser.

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

- Housekeeping staff can access their assigned tasks and requests related to their work. Room information is available in read-only mode, and staff cannot manually change room status.
- Maintenance staff can access only their assigned maintenance tickets.
- Maintenance staff can view, start, and resolve their assigned tickets.
- Maintenance staff cannot create, edit, delete, or close maintenance tickets.
- The manager has broader administrative access to the system.

Hiding menus or buttons in the frontend is not sufficient for access control. The backend must also validate the permissions required for each operation.

### 3.5.4 Guest Access and QR Code

Guests do not have independent user accounts or a dedicated staff-system dashboard in the current version.

The backend provides public API endpoints for guest request submission and review submission, including:

- `/api/public-guest-requests/`
- `/api/public-reviews/submit/`

However, the existence of public APIs does not mean that the guest-facing interface or the complete QR Code workflow has been implemented.

The `qrcode.react` library is included in the frontend dependencies, but the reviewed source does not contain a complete executable guest page or finalized room-specific QR Code workflow.

Therefore, the room-specific QR Code feature and guest-facing interface must be considered not yet implemented in the current version. They should not be documented as completed features.

## 3.6 Database Configuration

The main database configured in the backend is PostgreSQL.

The reviewed configuration contains the following settings:

| Setting | Value |
|---|---|
| Database engine | PostgreSQL |
| Database name | `hotel_management` |
| Username | `postgres` |
| Host | `localhost` |
| Port | `5432` |
| Password | Read from `DB_PASSWORD` |

The backend communicates with the database through the Django ORM.

A file named `db.sqlite3` was also found in the supplied project archive. However, the reviewed backend settings specify PostgreSQL. The purpose of the SQLite file and whether it is an old or test database should be determined before final distribution.

## 3.7 Environment Variables

The project configuration uses environment variables to manage application settings.

| Variable | Purpose |
|---|---|
| `SECRET_KEY` | Django secret key; the application raises an error if it is missing. |
| `DEBUG` | Controls Django debug mode; its default value is `False`. |
| `DB_PASSWORD` | PostgreSQL database password |
| `ALLOWED_HOSTS` | Defines the hosts allowed by Django |
| `CORS_ALLOWED_ORIGINS` | Defines the origins allowed to make cross-origin requests |
| `NEXT_PUBLIC_API_URL` | Defines the frontend API base URL |

Sensitive values must be stored outside the source code and must not be committed to a public repository.

In Next.js, variables prefixed with `NEXT_PUBLIC_` may be exposed to browser-side code. Therefore, passwords and confidential keys must not be stored in these variables.

To complete the installation documentation, the required variables and non-sensitive example values should be listed in a sample configuration file such as `.env.example`.

## 3.8 Architectural Security Considerations

In the current implementation, authentication tokens are stored in `localStorage`. This approach should be considered during the security review because JavaScript running on the same origin may be able to access the stored values.

The following items should be evaluated during the final security review:

- Cross-site scripting (XSS) risks and appropriate mitigation measures.
- Prevention of authentication token and sensitive information exposure.
- Application behavior when tokens expire or become invalid.
- Correct logout behavior and prevention of unauthorized access to protected pages.
- Server-side permission enforcement for all user roles.
- Security of public API endpoints.
- Validation of the relationship between guest requests and their associated rooms if the QR Code workflow is implemented.

The frontend `AuthGuard` checks whether an access token exists in the browser and redirects the user to the login page when no token is found. This check alone does not prove that the token is valid or that the user is authorized to perform an operation. Final authentication and authorization checks are performed by the backend.

## 3.9 Architecture and Design Diagrams

The following diagrams are required to complete the system design documentation:

- **System Architecture Diagram:** Shows the communication between the frontend, backend, and database.
- **Use Case Diagram:** Shows how different user roles interact with the system.
- **Entity Relationship Diagram (ERD):** Represents database entities and their relationships.
- **Sequence Diagrams:** Describe the sequence of interactions in important workflows.
- **Activity Diagrams:** Illustrate the steps and decisions within selected workflows.
- **Deployment Diagram:** Represents the runtime components and deployment environment.

These diagrams must be based on the final source code, database models, API routes, and verified system behavior.

## 3.10 Conclusion

The Hotel Management System follows an architecture that separates the frontend from the backend and uses APIs for communication between them.

The frontend is developed using Next.js, React, and TypeScript. The backend is implemented using Django and Django REST Framework. PostgreSQL is the main configured database, and authentication is implemented using JWT through Simple JWT.

The Django application structure, role management, API communication, and frontend page organization can be identified in the project source code.

Items such as the complete guest QR Code workflow, final security review, architecture diagrams, and final verification of authentication behavior remain to be completed in subsequent stages.

---

**Document version:** 1.1

**Document type:** System Architecture and Technology Stack

**Project:** Hotel Management System