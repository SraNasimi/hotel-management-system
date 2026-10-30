# 6. Installation and Configuration

> **Documentation status:** This guide reflects the verified development environment and current project configuration. The backend dependency manifest has been created and its installation has been checked. Django migrations were successfully applied during test execution, and the frontend production build completed successfully. However, a complete installation on a completely clean environment still requires independent verification.

## 6.1. Prerequisites

The following tools and technologies are used by the project:

| Tool / Technology | Version or Configuration |
|---|---|
| Python | 3.11.2 |
| Django | 5.2.17 |
| Node.js | 24.12.0 |
| npm | Distributed with Node.js |
| PostgreSQL | 18.6 |
| Django REST Framework | 3.18.1 |
| psycopg | 3.3.6 |
| Git | 2.51.2.windows.1 |

The backend is developed using Django and Django REST Framework. The frontend uses Next.js, React, and TypeScript.

## 6.2. Backend Setup

### Step 1: Open the Backend Directory

Open PowerShell and navigate to the backend directory:

```powershell
cd Desktop\hotel-management-system\backend
```

### Step 2: Create and Activate a Virtual Environment

Create a Python virtual environment:

```powershell
python -m venv venv
```

Activate it:

```powershell
.\venv\Scripts\Activate.ps1
```

### Step 3: Install Backend Dependencies

The backend dependency manifest is available in `requirements.txt`.

Install the required packages by running:

```powershell
python -m pip install -r requirements.txt
```

The current manifest includes:

- Django
- django-cors-headers
- Django REST Framework
- djangorestframework-simplejwt
- psycopg with binary support
- python-dotenv

The exact package versions are specified in `requirements.txt`. This file should be updated whenever project dependencies change.

### Step 4: Configure Environment Variables

Create or update the `.env` file in the backend directory.

Example configuration:

```dotenv
SECRET_KEY=replace-with-a-secure-random-secret
DEBUG=True
DB_PASSWORD=replace-with-your-local-postgres-password
```

These are sample values and must be replaced with values appropriate for the target environment.

- `SECRET_KEY` must be replaced with a secure, randomly generated value.
- `DEBUG=True` is intended only for local development.
- `DB_PASSWORD` must match the password of the PostgreSQL user configured for the project.

The `.env` file must not be committed to the Git repository.

### Step 5: Configure PostgreSQL

Start the PostgreSQL service and ensure that the required database and user exist.

The reported development configuration is:

| Setting | Value |
|---|---|
| Database name | `hotel_management` |
| Host | `localhost` |
| Port | `5432` |
| Database username | `postgres` |
| Password | Provided through `DB_PASSWORD` |

The database name, username, and connection settings must match the Django database configuration.

### Step 6: Apply Database Migrations

From the backend directory, run:

```powershell
python manage.py migrate
```

This command applies the available Django migrations to the configured database.

### Step 7: Create an Administrator Account

If an administrator account has not already been created, use:

```powershell
python manage.py createsuperuser
```

Follow the prompts to enter the required account information.

### Step 8: Check the Backend Configuration

Run the following command to check the Django configuration:

```powershell
python manage.py check
```

The verified development environment produced the following output:

```text
System check identified no issues (0 silenced).
```

### Step 9: Start the Backend Server

Start the local Django development server:

```powershell
python manage.py runserver
```

The default development address is:

`http://127.0.0.1:8000/`

A successful server startup alone does not guarantee that every API endpoint or application workflow is functioning correctly.

## 6.3. Frontend Setup

### Step 1: Open the Frontend Directory

Open another PowerShell window and navigate to the frontend directory:

```powershell
cd Desktop\hotel-management-system\frontend
```

### Step 2: Configure the API URL

Configure `NEXT_PUBLIC_API_URL` to match the actual backend address and API path.

Example:

```dotenv
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api
```

The value must be consistent with the way API request URLs are constructed in the frontend source code.

Variables prefixed with `NEXT_PUBLIC_` may be exposed to client-side code. Therefore, confidential information such as passwords and secret keys must never be stored in them.

### Step 3: Install Frontend Dependencies

If `package-lock.json` exists and is consistent with `package.json`, install the dependencies using:

```powershell
npm ci
```

Otherwise, review the dependency files and determine the appropriate installation procedure.

### Step 4: Start the Frontend Development Server

Run the following command:

```powershell
npm run dev
```

The default local development address is:

`http://localhost:3000`

### Step 5: Build the Production Version

To generate the frontend production build, run:

```powershell
npm run build
```

The frontend production build has been completed successfully in the project's development environment.

A successful build confirms that the build process completed; it does not independently guarantee that every page, API integration, or runtime workflow works correctly.

## 6.4. Security and Environment Notes

The following security practices should be observed before deployment:

- Never commit `SECRET_KEY`, database passwords, access tokens, or other confidential values to the source repository.
- Keep `DEBUG=True` restricted to local development and use `DEBUG=False` in production.
- Configure `ALLOWED_HOSTS` according to the actual domains used by the deployment environment.
- Restrict `CORS_ALLOWED_ORIGINS` to the permitted frontend origins.
- Do not assume that development addresses such as `localhost` and `127.0.0.1` are appropriate for production.
- Review the contents of `db.sqlite3` before sharing or distributing the project to avoid unintentionally exposing sensitive information or real data.
- Back up the database and required project data according to the project's backup policy.
- Configure HTTPS, secure cookies, and other production security settings before making the application publicly accessible.
- Keep the `.env` file outside version control.

## 6.5. Installation and Configuration Verification

The following checks have been performed in the current development environment:

| Verification Item | Result |
|---|---|
| Backend dependency manifest exists | Confirmed |
| Dependencies installed using `requirements.txt` | Successful |
| Django system check | No issues identified |
| Django migrations | Successfully applied during test execution |
| Backend automated test suite | 496 tests passed |
| Frontend production build | Successful |

These results demonstrate that the current development environment has been configured successfully. However, they should not be interpreted as proof that installation on a completely new machine or manual testing of every project feature has been completed.

## 6.6. Remaining Verification Tasks

Before considering the installation procedure fully reproducible, the following tasks should be completed:

1. Perform the complete installation procedure in a clean environment.
2. Verify PostgreSQL database creation and connection settings.
3. Confirm that all required migrations can be applied to a fresh database.
4. Verify that environment variables are loaded correctly by both the backend and frontend.
5. Start both applications and verify communication between the frontend and backend API.
6. Verify the initial administrator account creation procedure.
7. Review production settings, including allowed hosts, CORS, HTTPS, and secure cookies.
8. Compare all documented commands and paths against the final project repository structure.

**Final status:** The installation and configuration guide has been updated to reflect the verified development environment. Installation on a completely clean environment and production deployment still require independent verification.