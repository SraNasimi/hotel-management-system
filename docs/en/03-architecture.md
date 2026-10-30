# 3. System Architecture and Technology Stack

## 3.1 Architectural Overview

The Hotel Management System consists of two main components: a web frontend and an API backend.

The frontend is responsible for presenting the user interface, collecting user input, and sending requests to the backend. The backend handles server-side application logic, data validation, authentication, access control, and database operations.

The frontend communicates with the backend through API endpoints. Django REST Framework provides the API layer, while the Django ORM is used to interact with the database.

JWT-based authentication is configured through Simple JWT. However, the complete behavior of login, token refresh, logout, and authorization must be verified through code review and testing before being considered fully validated.

## 3.2 Technologies Used

The following technologies have been identified in the project structure and configuration.

| Layer | Technology | Evidence / Notes |
|---|---|---|
| Frontend framework | Next.js | Version declared in `package.json`: `16.3.6` |
| UI library | React | Version declared in `package.json`: `19.2.8` |
| Frontend language | TypeScript | `.tsx` files and `tsconfig.json` |
| Backend framework | Django | Installed version: `5.2.17` |
| API framework | Django REST Framework | `INSTALLED_APPS` and ViewSets |
| Authentication | Simple JWT | DRF configuration and token endpoints |
| Database | PostgreSQL | `DATABASES` configuration |
| Frontend API requests | Fetch API | `src/lib/api.ts` |
| Frontend routing | Next.js App Router | `src/app/` |

The versions listed above should be consistent with the project's dependency files and runtime environment. A version declared in a project file and a version installed in the execution environment are not necessarily the same.

## 3.3 Backend Organization

The backend is organized into Django domain applications. Each application is responsible for a particular area of hotel operations, such as rooms, guests, reservations, housekeeping, maintenance, inventory, and other operational workflows.

Common components within this structure include:

- **Models:** Define data entities, fields, and relationships.
- **Serializers:** Convert data into API-compatible formats and validate incoming data.
- **Views and ViewSets:** Implement operations and process API requests.
- **URLs:** Define API routes.
- **Permissions:** Determine whether users may access specific operations or records.

The main API routes are included through `config/urls.py`, with application endpoints organized under the `/api/` prefix.

The main authentication endpoints are:

- `/api/token/` — obtains authentication tokens.
- `/api/token/refresh/` — refreshes an access token.

Detailed endpoint behavior, HTTP methods, request and response formats, and permissions should be documented in the API reference.

## 3.4 Frontend Organization

The main frontend pages and routes are located under `src/app/`. The project uses the Next.js App Router, with dashboard-related routes organized under the `(dashboard)` route group.

The `src/lib/api.ts` module centralizes much of the frontend's communication with the backend. Its responsibilities in the current implementation include:

- Sending requests to API endpoints.
- Reading the access token from `localStorage`.
- Adding an `Authorization: Bearer ...` header when a token is available.
- Attempting token refresh under certain conditions, including some `401 Unauthorized` responses.
- Processing API errors and converting them into errors that can be handled by the frontend.

The `AuthGuard` component checks for an access token before rendering protected content.

However, the presence of a token in browser storage does not by itself prove that the token is valid or that the user is authorized to perform an operation. Authentication and authorization must also be enforced by the backend.

## 3.5 Authentication and Authorization

Authentication and authorization involve both the frontend and the backend.

### 3.5.1 Authentication Workflow

The general authentication workflow is as follows:

1. The user enters a username and password in the frontend.
2. The frontend sends an authentication request to `/api/token/`.
3. If authentication succeeds, the frontend receives the tokens returned by the API.
4. According to the current implementation, the tokens are stored in `localStorage`.
5. API requests include the access token in the `Authorization: Bearer ...` header when available.
6. Under the configured conditions, the frontend can request a new access token through `/api/token/refresh/`.

The behavior of logout, token expiration, failed refresh attempts, and redirection to the login page must be verified through testing.

### 3.5.2 Authorization

The reported Django REST Framework defaults include JWT authentication and `IsAuthenticated`. Individual views may define custom permissions or allow public access. Therefore, each API endpoint must be reviewed separately.

The system defines five user roles:

- **MANAGER**
- **RECEPTION**
- **HOUSEKEEPING**
- **MAINTENANCE**
- **INVENTORY**

Each role must have access only to the operations permitted for that role.

Important access restrictions include:

- Housekeeping staff can access their assigned tasks and related housekeeping requests. Room information is view-only for this role, and staff cannot manually change room status.
- Maintenance staff can access their assigned maintenance tickets and perform the permitted operations: viewing, starting, and resolving tickets.
- Maintenance staff cannot create, edit, delete, or close maintenance tickets.
- Task and ticket assignment restrictions must be enforced by the backend, not only by the frontend.

Frontend menu visibility and route guards are not substitutes for server-side authorization. The backend must enforce permissions for every protected operation.

### 3.5.3 Guest Access Workflow

Guests do not have separate user accounts or an independent system dashboard.

The intended guest-facing workflow uses a room-specific QR Code. Guests can scan the QR Code to submit room-related service requests and provide reviews.

This workflow is designed to operate without requiring a separate guest login system. The relationship between the QR Code, room, guest request, and review must be verified through implementation review and runtime testing.

### 3.5.4 Security Considerations

In the current implementation, authentication tokens are stored in `localStorage`. This approach should be considered during the security review because JavaScript executing in the same origin may be able to access these values.

The project should be reviewed for:

- Cross-site scripting (XSS) risks and appropriate mitigation measures.
- Exposure of authentication tokens and sensitive information.
- Correct handling of expired or invalid tokens.
- Proper logout behavior and prevention of unauthorized access to protected pages.
- Server-side permission enforcement for different user roles.

These are security considerations to evaluate; they do not necessarily indicate that a vulnerability has been confirmed.

## 3.6 Database Configuration

The supplied backend configuration specifies PostgreSQL with the following settings:

| Setting | Configured Value |
|---|---|
| Database engine | PostgreSQL |
| Database name | `hotel_management` |
| Host | `localhost` |
| Port | `5432` |
| Database username | `postgres` |
| Database password | Read from `DB_PASSWORD` |

These values describe the supplied configuration. They do not independently confirm that the database is running or that a successful connection has been established.

The supplied project archive also contains a `db.sqlite3` file, while the reviewed database settings specify PostgreSQL rather than SQLite.

Before final distribution, the purpose and contents of this file, whether it is an old or test database, and whether it is still needed should be investigated. It should not be assumed to be the active application database.

## 3.7 Environment Variables

The following environment variables have been identified in the project configuration:

| Variable | Purpose |
|---|---|
| `SECRET_KEY` | Django secret key. The reported configuration raises an error if it is missing. |
| `DEBUG` | Controls Django's debug mode; the reported default is `False`. |
| `DB_PASSWORD` | Password used to connect to PostgreSQL. |
| `NEXT_PUBLIC_API_URL` | Base API URL used by the frontend to construct request URLs. |

Before final delivery, the required variables should be documented in an example configuration file, such as `.env.example`. Actual secret values must be kept out of the source repository.

Variables prefixed with `NEXT_PUBLIC_` in Next.js are intended for values that may be exposed to the browser. They must not contain passwords, secret keys, or other confidential information.

## 3.8 Interaction Between System Components

The conceptual interaction between the main system components follows these steps:

1. A user interacts with the application through a web browser.
2. The frontend sends the required request to the backend API.
3. The backend processes the request and performs the applicable authentication, authorization, and validation checks.
4. When necessary, the backend accesses the database through the Django ORM.
5. The backend returns the processing result through the API response.
6. The frontend processes the response and presents the result to the user.

This description represents the conceptual communication flow and does not replace the final system architecture diagram.

## 3.9 Architecture and Design Diagrams

The following diagrams are intentionally omitted from this revision and will be prepared during the design-documentation stage:

- **System Architecture Diagram:** Illustrates the major application components and their interactions.
- **Use Case Diagram:** Illustrates the interactions between user roles and system functions.
- **Entity-Relationship Diagram (ERD):** Represents database entities and their relationships.
- **Sequence Diagrams:** Describe the interactions involved in important workflows.
- **Activity Diagrams:** Illustrate the steps and decisions within selected processes.
- **Deployment Diagram:** Represents the application's runtime components and deployment environment.

All diagrams must be consistent with the final source code, database models, API routes, and verified application behavior.

## 3.10 Conclusion

The Hotel Management System follows an architecture that separates the web interface from server-side application logic and uses APIs for communication between these components.

The frontend is developed using Next.js, React, and TypeScript, while the backend is implemented using Django and Django REST Framework. The supplied database configuration indicates the use of PostgreSQL, and JWT-based authentication is configured through Simple JWT.

Finalizing this document requires verification of the technology versions, database connectivity, authentication and authorization behavior, and the preparation of the architecture and design diagrams.

**Document version:** 1.0  
**Document type:** System Architecture and Technology Stack  
**Project:** Hotel Management System