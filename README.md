# Hotel Management System

A web-based hotel operations management system developed as a bachelor's degree project using Django REST Framework, PostgreSQL, and Next.js.

The application provides role-based access to hotel operations through a RESTful API and a responsive web interface. It also provides selected guest-facing services through room-specific QR Codes without requiring guests to create staff accounts.

## Main Features

- JWT-based authentication, token refresh, and logout
- Role-based dashboards and access permissions
- Room and guest management
- Reservation management
- Housekeeping operations
- Guest service requests through room-specific QR Codes
- Guest request tracking through tracking codes
- Maintenance ticket management
- Asset management
- Inventory and food-expiry tracking
- Purchasing request management
- Employee management
- Task management
- Expense tracking
- Guest reviews and feedback
- Notifications and dashboard reporting
- Hotel activity timeline

## User Roles

The system supports five staff roles:

| Role | Main Responsibilities |
|---|---|
| **Manager** | Hotel-wide operational overview and management access |
| **Reception** | Reception operations, guest information, reservations, and permitted task-related workflows |
| **Housekeeping** | Assigned housekeeping duties and related room information |
| **Maintenance** | Assigned maintenance tickets and permitted ticket actions |
| **Inventory** | Inventory operations and purchasing workflows |

Access to application features is controlled by authentication and role-based permission rules. Available actions vary according to each role's implemented permissions.

Guests can use the room-specific QR Code workflow to submit service requests and reviews under the defined conditions. They do not need a staff account or access to the staff dashboard.

## Technology Stack

### Backend

- Python 3.11
- Django 5.2.17
- Django REST Framework 3.18.1
- djangorestframework-simplejwt 5.5.1
- PostgreSQL 18.6
- psycopg 3.3.6
- django-cors-headers 4.9.0
- python-dotenv 1.2.3

### Frontend

- Next.js 16.3.6
- React 19.2.8
- TypeScript 5
- Tailwind CSS 4
- ESLint 9
- jwt-decode 4
- qrcode.react 4

## Requirements

Install the following software before setting up the project:

- Python 3.11
- Node.js and npm
- PostgreSQL
- Git (if cloning the repository)

Backend dependencies are pinned in `backend/requirements.txt`. Frontend dependencies are managed through `frontend/package-lock.json`.

## Installation and Setup

The following instructions describe local development setup on Windows using PowerShell.

### 1. Clone the repository

```powershell
git clone <repository-url>
cd hotel-management-system
```

If you already have the project source code, open its root directory in your terminal.

### 2. Create the PostgreSQL database

Start PostgreSQL and create a database named `hotel_management`.

For example, using `psql`:

```sql
CREATE DATABASE hotel_management;
```

Make sure the PostgreSQL user has permission to connect to and use this database.

### 3. Configure the backend environment

Open the backend directory:

```powershell
cd backend
```

Create a Python virtual environment:

```powershell
python -m venv venv
```

Activate it:

```powershell
.\venv\Scripts\Activate.ps1
```

If PowerShell blocks script execution, use an appropriate execution policy for your environment or activate the virtual environment through another terminal.

Create your local environment file:

```powershell
Copy-Item .env.example .env
```

Open `backend/.env` and replace the placeholder values with your own configuration.

Example local development configuration:

```dotenv
DB_PASSWORD=your_database_password
SECRET_KEY=replace_with_a_new_django_secret_key
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1
CORS_ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
```

The backend environment file supports the following variables:

| Variable | Purpose |
|---|---|
| `DB_PASSWORD` | PostgreSQL database password |
| `SECRET_KEY` | Django secret key |
| `DEBUG` | Enables or disables Django debug mode |
| `ALLOWED_HOSTS` | Hosts allowed to access the Django application |
| `CORS_ALLOWED_ORIGINS` | Frontend origins allowed by the backend |

Both `DB_PASSWORD` and `SECRET_KEY` are required by the current backend configuration.

**Important security notes:**

- Keep `.env` private and do not commit it to version control.
- Generate a strong, unique Django `SECRET_KEY`.
- `DEBUG=True` is intended for local development only.
- Configure `ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS` according to the environment.
- Do not use development credentials or settings for public deployment.

### 4. Install backend dependencies

Make sure the virtual environment is active and run:

```powershell
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

### 5. Apply database migrations

From the `backend/` directory, run:

```powershell
python manage.py migrate
```

To create an administrator account if needed:

```powershell
python manage.py createsuperuser
```

**Important:** Creating a Django superuser does not automatically assign the application's `MANAGER` role. The application role must be configured separately through the project's supported user-management process.

### 6. Start the backend server

Run:

```powershell
python manage.py runserver 127.0.0.1:8000
```

The backend API base URL is:

`http://127.0.0.1:8000/api`

The Django administration panel is available at:

`http://127.0.0.1:8000/admin/`

Keep this terminal running.

### 7. Configure and start the frontend

Open a second PowerShell terminal and navigate to the project root if necessary.

Enter the frontend directory:

```powershell
cd frontend
```

Create a `.env.local` file inside `frontend/`:

```dotenv
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api
```

Install frontend dependencies:

```powershell
npm ci
```

Start the development server:

```powershell
npm run dev
```

Open the application in your browser:

`http://localhost:3000`

Keep both backend and frontend servers running while using the application.

## Common Development Commands

### Backend

Run these commands from the `backend/` directory with the virtual environment activated:

| Command | Purpose |
|---|---|
| `python manage.py check` | Check Django configuration |
| `python manage.py migrate` | Apply database migrations |
| `python manage.py makemigrations` | Generate migration files when model changes require them |
| `python manage.py createsuperuser` | Create a Django superuser account |
| `python manage.py test` | Run backend tests |
| `python manage.py runserver 127.0.0.1:8000` | Start the development server |
| `python manage.py check --deploy` | Check deployment-related Django security settings |

### Frontend

Run these commands from the `frontend/` directory:

| Command | Purpose |
|---|---|
| `npm ci` | Install dependencies from the lock file |
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint |

Run `npm run build` before using `npm run start`.

## API and Authentication

The local development API uses the following base URL:

`http://127.0.0.1:8000/api`

Important authentication and dashboard endpoints include:

| Endpoint | Purpose |
|---|---|
| `/api/token/` | Obtain JWT access and refresh tokens |
| `/api/token/refresh/` | Refresh an access token |
| `/api/dashboard/` | Retrieve role-specific dashboard information |
| `/api/users/me/` | Retrieve the authenticated user's information |

The frontend reads the API base URL from `NEXT_PUBLIC_API_URL`.

This variable is exposed to the browser by Next.js. It must contain only the API address and must never include passwords, secret keys, or other private credentials.

For detailed endpoint information, refer to the API reference in the documentation directory.

## Security Notes

- Never commit `backend/.env` or `frontend/.env.local`.
- Use a strong, randomly generated Django `SECRET_KEY`.
- Keep `DEBUG=True` only during local development.
- Configure appropriate `ALLOWED_HOSTS` and CORS origins.
- Use secure production database credentials.
- Configure HTTPS and appropriate cookie and session security settings before public deployment.
- Review static and media file handling before production deployment.
- Assign users only the permissions required for their roles.
- Never include real passwords, access tokens, or secret keys in source control, screenshots, or documentation.

The backend security and permission review covered 17 application modules. This review does not replace deployment-specific security configuration or a final assessment of the production environment.

The current local development configuration must not be considered a production deployment configuration.

## Project Structure

The following is a simplified overview of the project structure:

```text
hotel-management-system/
|
|-- backend/
|   |-- config/
|   |-- users/
|   |-- rooms/
|   |-- guests/
|   |-- reservations/
|   |-- housekeeping/
|   |-- maintenance/
|   |-- assets/
|   |-- inventory/
|   |-- purchasing/
|   |-- employees/
|   |-- tasks/
|   |-- expenses/
|   |-- reviews/
|   |-- notifications/
|   |-- guest_requests/
|   |-- food_expiry/
|   |-- hotel_timeline/
|   |-- manage.py
|   |-- requirements.txt
|   |-- .env.example
|
|-- frontend/
|   |-- public/
|   |-- src/
|   |-- package.json
|   |-- package-lock.json
|
|-- docs/
|   |-- README.md
|   |-- fa/
|   |-- en/
|
|-- README.md
```

This structure is intended as a high-level overview. Some application folders may contain additional files and subdirectories.

## Testing and Verification Status

The following results were recorded during the latest full development validation:

- **Backend automated tests:** All 1036 tests passed successfully. Execution time: 1462.587 seconds. Final result: `OK`.
- **Django system check:** `python manage.py check` completed successfully with no issues.
- **Migration consistency:** `python manage.py makemigrations --check --dry-run` reported `No changes detected`.
- **Unapplied migrations:** `python manage.py migrate --check` completed without errors.
- **Frontend production build:** `npm run build` completed successfully. TypeScript validation passed, and all 23 routes were generated.
- **Backend security and permission review:** 17 application modules reviewed.
- **Authentication manual tests:** The documented authentication and logout scenarios passed during manual verification.

The manual authentication scenarios included:

- Rejection of login attempts with incorrect credentials.
- Successful access-token refresh when the access token is missing and the refresh token is valid.
- Remaining on the login page after logout and browser Back navigation.
- Removal of both access and refresh tokens after logout.
- Redirection to the login page when accessing the dashboard directly after logout.

### Existing Manual Test Evidence

Some application workflows have already been tested manually:

- **Guest QR workflow:** Opening a room QR Code, submitting a guest request, and transitioning the request through `PENDING`, `IN_PROGRESS`, and `COMPLETED` were tested. The response to an attempt to submit a duplicate review was also checked. One observed discrepancy remains to be reviewed: the QR page for Room 104 displayed the description "Room 4".
- **Purchasing workflow:** Practical tests covered creating, approving, rejecting, and completing purchase requests. Tissue Box request #15 moved from `PENDING` to `APPROVED` and then `COMPLETED`. Water Bottle request #17 was rejected, while request #18 was completed.
- **Purchasing categories:** The Active section contains `PENDING` and `APPROVED` requests, while the History section contains `COMPLETED` and `REJECTED` requests.

### Remaining Manual Verification

Comprehensive manual end-to-end testing and evidence collection remain outstanding for the following modules and workflows:

- Maintenance
- Assets
- Tasks
- Inventory
- Purchasing
- Expenses
- Employees
- Reviews
- Timeline
- Notifications
- Complete guest QR scenarios, including valid, invalid, and inactive-room QR Codes
- Role-based access and interface behavior across important workflows

Existing practical evidence for selected scenarios must not be confused with completion of comprehensive manual testing for an entire module.

Automated backend tests do not replace manual end-to-end testing. A separate passing automated frontend test suite has not been confirmed.

### Production Deployment Check

The Django deployment check (`python manage.py check --deploy`) reported five warnings in the current development configuration:

- `security.W004`: `SECURE_HSTS_SECONDS` is not configured.
- `security.W008`: `SECURE_SSL_REDIRECT` is not enabled.
- `security.W012`: `SESSION_COOKIE_SECURE` is not enabled.
- `security.W016`: `CSRF_COOKIE_SECURE` is not enabled.
- `security.W018`: `DEBUG` is enabled.

These settings must be configured according to the target production infrastructure. HTTPS and proxy configuration should be verified before enabling the related security settings. The current local development configuration must not be considered production-ready.

The validation results above reflect automated and manual checks performed in the development environment. They do not guarantee that every possible defect has been identified or that all workflows have been verified in a clean production environment.

Manual end-to-end testing, collection of remaining test evidence, and deployment-specific security configuration remain outstanding before final submission and public deployment.

## Documentation

The project includes bilingual documentation in Persian and English.

Start with the documentation index:

- [Documentation Index](docs/README.md)
- [Persian Documentation](docs/fa/README.md)
- [English Documentation](docs/en/README.md)

The documentation covers:

1. Project overview
2. Functional and non-functional requirements
3. System architecture
4. Modules and user roles
5. API reference
6. Installation and configuration
7. Testing and known gaps
8. User guide outline
9. Final academic report outline

## Notes

- No demo credentials are provided in this repository.
- Use accounts configured in your local database.
- The installation instructions are intended for local development.
- Review the documentation and configuration files before deploying the application publicly.
- [نسخه فارسی README](README.fa.md)