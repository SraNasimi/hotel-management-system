# Hotel Management System

A web-based hotel operations management system developed as a bachelor's project using Django REST Framework and Next.js. The application provides role-based access to hotel operations through a RESTful API and a responsive web interface.

## Main Features

- JWT-based authentication and token refresh
- Role-based dashboards and access permissions
- Room and guest management
- Reservation management
- Housekeeping operations
- Guest service requests through room-specific QR Codes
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
- Shared frontend error handling

## User Roles

The system supports five user roles:

| Role | Main Responsibilities |
|---|---|
| **Manager** | Hotel-wide operational overview and management access |
| **Reception** | Reception operations, guest information, reservations, and permitted task-related workflows |
| **Housekeeping** | Assigned housekeeping duties and related room information |
| **Maintenance** | Assigned maintenance tickets and permitted ticket actions |
| **Inventory** | Inventory operations and purchasing workflows |

Access to application features is controlled by authentication and role-based permission rules. Available actions vary according to each role's implemented permissions.

Guests using the room-specific QR Code workflow do not need a staff account or access to the staff dashboard.

## Technology Stack

### Backend

- Python 3.11
- Django 5.2
- Django REST Framework
- Simple JWT
- PostgreSQL
- `psycopg` PostgreSQL driver
- `python-dotenv`

### Frontend

- Next.js 16
- React 19
- TypeScript
- Tailwind CSS
- ESLint

## Requirements

Install the following software before setting up the project:

- Python 3.11
- Node.js and npm
- PostgreSQL
- Git (if cloning the repository)

The example backend environment file contains the following configuration variables:

| Variable | Purpose |
|---|---|
| `DB_PASSWORD` | PostgreSQL database password |
| `SECRET_KEY` | Django secret key |
| `DEBUG` | Enables or disables Django debug mode |
| `ALLOWED_HOSTS` | Hosts allowed to access the Django application |
| `CORS_ALLOWED_ORIGINS` | Frontend origins allowed by the backend |

The local database configuration uses these default connection values:

| Setting | Default value |
|---|---|
| Database | `hotel_management` |
| Username | `postgres` |
| Host | `localhost` |
| Port | `5432` |
| Password | Read from `DB_PASSWORD` |

Database connection settings can be adjusted in `backend/config/settings.py` and the backend environment configuration.

## Installation and Setup

The following instructions describe local development setup on Windows using PowerShell.

### 1. Clone the repository

If you are using Git:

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

Create your local environment file by copying the example:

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

**Important security notes:**

- Keep `.env` private and do not commit it to version control.
- Generate a strong, unique Django `SECRET_KEY`.
- `DEBUG=True` is intended for local development only.
- Configure `ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS` according to the environment in which the application runs.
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
| `python manage.py createsuperuser` | Create an administrator account |
| `python manage.py test` | Run backend tests |
| `python manage.py runserver 127.0.0.1:8000` | Start the development server |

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
| `/api/dashboard/` | Retrieve dashboard information |

The frontend reads the API base URL from `NEXT_PUBLIC_API_URL`.

This variable is exposed to the browser by Next.js. It must contain only the API address and must never include passwords, secret keys, or other private credentials.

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

The backend security review covered 17 application modules. This review does not replace deployment-specific security configuration or a final assessment of the production environment.

The current local development configuration should not be considered a production deployment configuration.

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

The following verification results have been recorded in the development environment:

- **Backend automated tests:** 774 tests passed.
- **Django system check:** `python manage.py check` completed without reported issues.
- **Frontend production build:** `npm run build` completed successfully.
- **Backend security review:** 17 application modules reviewed.
- **Authentication manual tests:** The documented authentication and logout scenarios passed.

The manual authentication scenarios included:

- Rejection of login attempts with incorrect credentials.
- Successful access-token refresh when the access token is missing and the refresh token is valid.
- Remaining on the login page after logout and browser Back navigation.
- Removal of both access and refresh tokens after logout.
- Redirection to the login page when accessing the dashboard directly after logout.

The guest QR Code workflow and the Purchasing module's Active and History views have been implemented. End-to-end manual test evidence for these workflows still needs to be recorded.

These results reflect checks performed in the development environment. They do not guarantee that every possible defect has been identified or that all workflows have been verified in a clean production environment.

A final review of application behavior, permissions, deployment security settings, and outstanding manual test evidence is required before final submission and deployment.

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