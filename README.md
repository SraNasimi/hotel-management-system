# Hotel Management System

A web-based hotel operations management system built with Django REST
Framework and Next.js. It provides role-based access to day-to-day hotel
workflows through a REST API and a responsive web interface.

## Main Features

-   JWT-based authentication
-   Role-based dashboards and permissions
-   Room and guest management
-   Reservation management
-   Housekeeping tasks and guest requests
-   Maintenance tickets
-   Inventory and food-expiry tracking
-   Purchasing requests
-   Employee and task management
-   Expenses and reviews
-   Notifications and dashboard reporting
-   Hotel activity timeline
-   Shared frontend error handling

## User Roles

The system includes these roles:

-   **Manager** --- hotel-wide operational overview and management
    access
-   **Reception** --- reception and guest/reservation workflows
-   **Housekeeping** --- assigned housekeeping work and related room
    information
-   **Maintenance** --- assigned maintenance tickets and permitted
    ticket actions
-   **Inventory** --- inventory and purchasing workflows

Access is controlled by the application's authentication and permission
rules. The exact actions available to each role depend on the
implemented permissions.

## Technology Stack

### Backend

-   Python 3.11
-   Django 5.2
-   Django REST Framework
-   Simple JWT
-   PostgreSQL
-   `psycopg` PostgreSQL driver
-   `python-dotenv`

### Frontend

-   Next.js 16
-   React 19
-   TypeScript
-   Tailwind CSS
-   ESLint

## Requirements

Install the following before setup:

-   Python 3.11
-   Node.js and npm
-   PostgreSQL
-   Git (if cloning the repository)

The current backend settings expect PostgreSQL at `localhost:5432`, with
a database named `hotel_management` and the PostgreSQL user `postgres`.

## Setup

Run commands from the project root unless a step says otherwise.

### 1. Configure PostgreSQL

Start PostgreSQL and create a database named `hotel_management`. For
example, from `psql` as a database administrator:

``` sql
CREATE DATABASE hotel_management;
```

If the `postgres` role does not already exist, create or configure a
database role and adjust `backend/config/settings.py` accordingly.
Ensure the role has permission to connect to and use the
`hotel_management` database.

### 2. Configure the backend environment

Create `backend/.env` with the following variables. Replace the
placeholders with your own values; do not commit this file.

``` dotenv
SECRET_KEY=replace-with-a-long-random-secret-key
DEBUG=True
DB_PASSWORD=your_postgres_password
```

`SECRET_KEY` must be a private, randomly generated Django secret. Keep
`DEBUG=True` only for local development. Do not use development settings
for a public production deployment.

The database name, database username, host, and port are currently
configured in `backend/config/settings.py`: - Database:
`hotel_management` - User: `postgres` - Host: `localhost` - Port:
`5432` - Password: read from `DB_PASSWORD`

### 3. Install backend dependencies

Open PowerShell:

``` powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install Django==5.2.17 django-cors-headers==4.9.0 djangorestframework==3.18.1 djangorestframework-simplejwt==5.5.1 psycopg[binary]==3.3.6 python-dotenv==1.2.3
```

If PowerShell blocks virtual-environment activation, you can run the
environment's Python directly with `.\venv\Scripts\python.exe` instead
of changing the execution policy.

### 4. Apply database migrations

With the virtual environment active and the backend `.env` configured:

``` powershell
python manage.py migrate
```

Create an administrator account if needed:

``` powershell
python manage.py createsuperuser
```

### 5. Start the backend

From the `backend` directory:

``` powershell
python manage.py runserver 127.0.0.1:8000
```

The backend API base URL is:

`http://127.0.0.1:8000/api`

The Django admin site is available at:

`http://127.0.0.1:8000/admin/`

Keep this terminal running.

### 6. Configure and start the frontend

Open a second PowerShell terminal:

``` powershell
cd frontend
```

Create `frontend/.env.local` containing:

``` dotenv
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api
```

Install frontend dependencies and start the development server:

``` powershell
npm ci
npm run dev
```

Open:

`http://localhost:3000`

Keep the backend and frontend terminals running while using the
application.

## Common Development Commands

### Backend

Run these from `backend/` with the virtual environment active:

``` powershell
python manage.py check
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver 127.0.0.1:8000
```

### Frontend

Run these from `frontend/`:

``` powershell
npm run dev
npm run build
npm run start
npm run lint
```

`npm run start` serves a production build; run `npm run build` first.

## API and Authentication

-   API base URL for local development: `http://127.0.0.1:8000/api`
-   JWT token endpoint: `/api/token/`
-   JWT refresh endpoint: `/api/token/refresh/`
-   Dashboard endpoint: `/api/dashboard/`

The frontend reads its API base URL from `NEXT_PUBLIC_API_URL`. This
variable is exposed to the browser by Next.js, so it must not contain
passwords, secret keys, or other credentials.

## Security Notes

-   Never commit `backend/.env` or `frontend/.env.local`.
-   Use a strong, randomly generated `SECRET_KEY`.
-   Keep `DEBUG=True` for local development only.
-   Before public deployment, configure HTTPS, secure cookies, allowed
    hosts, production database credentials, static/media handling, and
    the relevant Django security settings.
-   Create separate user accounts with only the permissions needed for
    each role.
-   Do not put real passwords, access tokens, or secret keys in
    screenshots, source control, or project documentation.

## Project Structure

``` text
hotel-management-system/
├── backend/
│   ├── config/
│   ├── rooms/
│   ├── guests/
│   ├── reservations/
│   ├── housekeeping/
│   ├── maintenance/
│   ├── inventory/
│   ├── purchasing/
│   ├── employees/
│   ├── tasks/
│   ├── notifications/
│   ├── expenses/
│   ├── reviews/
│   ├── guest_requests/
│   ├── food_expiry/
│   ├── hotel_timeline/
│   ├── users/
│   └── manage.py
└── frontend/
    ├── public/
    ├── src/
    ├── package.json
    └── package-lock.json
```

## Testing Status

The project has been manually tested for the Manager, Reception,
Housekeeping, Maintenance, and Inventory roles in the current
development environment. The frontend production build completed
successfully in that environment. These results describe the checks
performed and do not guarantee that every possible issue has been found.

## Notes

-   No demo credentials are included in this README. Use accounts
    configured for your local database.
-   This document describes the current local development setup. Review
    configuration and deployment requirements before hosting the system
    publicly.
