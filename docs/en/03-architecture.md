# 3. System Architecture and Technology Stack

## 3.1 Architectural Overview

The Hotel Management System consists of two main components: a web frontend and an API backend. The frontend is responsible for presenting the user interface, collecting user input, and sending requests to the backend. The backend handles server-side application logic, data validation, access control, and database operations.

The frontend communicates with the backend through API endpoints. Django REST Framework provides the API layer, while the Django ORM is used to interact with the database.

JWT-based authentication is configured through Simple JWT. However, the complete behavior of login, token refresh, logout, and authorization must be verified through testing before being considered fully validated.

## 3.2 Technologies Observed

The following technologies have been identified in the supplied project structure and configuration.

| Layer | Technology | Evidence / Notes |
|---|---|---|
| Frontend framework | Next.js | Version declared in `package.json`: `16.3.6` |
| UI library | React | Version declared in `package.json`: `19.2.8` |
| Frontend language | TypeScript | `.tsx` files and `tsconfig.json` |
| Backend framework | Django | The exact installed version must be verified in the runtime environment. |
| API framework | Django REST Framework | `INSTALLED_APPS` and ViewSets |
| Authentication | Simple JWT | DRF configuration and token endpoints |
| Database | PostgreSQL | `DATABASES` configuration |
| Frontend API requests | Fetch API | `src/lib/api.ts` |
| Frontend routing | Next.js App Router | `src/app/` |

Versions declared in project files do not necessarily prove which versions are installed in the runtime environment. Final version information should be confirmed using the dependency files and the actual execution environment.

## 3.3 Backend Organization

The backend is organized into Django domain applications, each responsible for a particular area of hotel operations, such as rooms, guests, reservations, housekeeping, maintenance, inventory, and other operational workflows.

Common components within this structure include:

- **Models:** Define data entities and their structure.
- **Serializers:** Convert data for API communication and validate incoming data.
- **Views and ViewSets:** Implement operations and process API requests.
- **URLs:** Define API routes.
- **Permissions:** Determine whether users may access specific operations or records.

The main API routes are included through `config/urls.py`, with application endpoints organized under the `/api/` prefix. The JWT token endpoints are:

- `/api/token/` — obtain authentication tokens.
- `/api/token/refresh/` — refresh an access token.

Detailed endpoint behavior and permissions should be documented in the API reference.

## 3.4 Frontend Organization

The main frontend pages and routes are located under `src/app/`. The project uses the Next.js App Router, with dashboard-related routes organized under the `(dashboard)` route group.

The `src/lib/api.ts` module centralizes much of the frontend's communication with the backend. According to the described implementation, its responsibilities include:

- Sending requests to API endpoints.
- Reading the access token from `localStorage`.
- Adding an `Authorization: Bearer ...` header when a token is available.
- Attempting token refresh for certain `401 Unauthorized` responses.
- Converting API failures into JavaScript errors for frontend handling.

The `AuthGuard` component checks for an access token before rendering protected content. However, the presence of a token in browser storage does not by itself prove that the token is valid or that the user is authorized to perform an operation. These checks must also be enforced by the backend.

## 3.5 Authentication and Authorization

Authentication and authorization involve both the frontend and the backend.

### 3.5.1 Authentication Workflow

1. The user enters login credentials in the frontend.
2. The frontend sends an authentication request to `/api/token/`.
3. If authentication succeeds, the frontend receives the tokens returned by the API.
4. According to the described implementation, the tokens are stored in `localStorage`.
5. API requests include the access token in the `Authorization: Bearer ...` header when available.
6. Under the configured conditions, the frontend can request a new access token through `/api/token/refresh/`.

The behavior of logout, token expiration, failed refresh attempts, and redirection to the login page must be verified through testing.

### 3.5.2 Authorization

The reported Django REST Framework defaults include JWT authentication and `IsAuthenticated`. Individual views may define custom permissions or allow public access, so each API endpoint must be reviewed separately.

Frontend menu visibility and route guards are not substitutes for server-side authorization. The backend must enforce permissions for every protected operation.

### 3.5.3 Security Considerations

Storing authentication tokens in `localStorage` should be considered during the security review because JavaScript executing in the same origin may be able to access those values.

The project should be reviewed for cross-site scripting (XSS) risks, exposure of sensitive information, and appropriate session handling. These are security considerations to evaluate, not claims that a vulnerability has necessarily been confirmed.

## 3.6 Database Configuration

The supplied backend configuration specifies a PostgreSQL database with the following settings:

| Setting | Configured Value |
|---|---|
| Database engine | PostgreSQL |
| Database name | `hotel_management` |
| Host | `localhost` |
| Port | `5432` |
| Database username | `postgres` |
| Database password | Read from `DB_PASSWORD` |

These values describe the supplied configuration; they do not independently confirm that the database is running or that a successful connection has been established.

The supplied archive also contains a `db.sqlite3` file, while the reviewed database settings specify PostgreSQL rather than SQLite. Before distribution, the file's purpose, contents, and continued necessity should be investigated. It should not be assumed to be the active application database.

## 3.7 Environment Variables

The following environment variables have been identified in the project configuration:

| Variable | Purpose |
|---|---|
| `SECRET_KEY` | Django secret key. The reported configuration raises an error if it is missing. |
| `DEBUG` | Controls Django's debug mode; the reported default is `False`. |
| `DB_PASSWORD` | Password used to connect to PostgreSQL. |
| `NEXT_PUBLIC_API_URL` | Base API URL used by the frontend to construct request URLs. |

Before final delivery, the required variables should be documented in an example configuration file, and real secret values should be kept out of the source repository.

Variables prefixed with `NEXT_PUBLIC_` are intended for values that may be exposed to the browser in Next.js. They must not contain passwords, secret keys, or other confidential values.

## 3.8 Interaction Between System Components

The conceptual interaction between the main components follows this sequence:

1. A user interacts with the application through a web browser.
2. The frontend sends the required request to the backend API.
3. The backend processes the request and performs the applicable authentication, authorization, and validation checks.
4. When necessary, the backend accesses the database through the Django ORM.
5. The backend returns a response through the API.
6. The frontend processes the response and presents the result to the user.

This description represents the conceptual communication flow and will be complemented by a system architecture diagram in a later documentation revision.

## 3.9 Architecture and Design Diagrams

The following diagrams are intentionally omitted from this revision and will be prepared during the design-documentation stage:

- **System Architecture Diagram:** illustrates the major application components and their interactions.
- **Use Case Diagram:** illustrates the interactions between user roles and system functions.
- **Entity-Relationship Diagram (ERD):** represents database entities and their relationships.
- **Sequence Diagrams:** describe the interactions involved in important workflows.
- **Activity Diagrams:** illustrate the steps and decisions within selected processes.
- **Deployment Diagram:** represents the application's runtime components and deployment environment.

All diagrams must be consistent with the final source code, database models, API routes, and verified application behavior.

## 3.10 Conclusion

The Hotel Management System follows an architecture that separates the web interface from server-side application logic and uses APIs for communication between these components. The frontend uses Next.js and React, while the backend uses Django and Django REST Framework. The supplied configuration also indicates PostgreSQL database settings and JWT-based authentication.

This document should be finalized after verifying the installed technology versions, database connectivity, authentication and authorization behavior, and the results of relevant tests.

**Document version:** 1.0  
**Document type:** System Architecture and Technology Stack  
**Project:** Hotel Management System