# 6. Installation and Configuration

> **Documentation status:** This document is based on the current backend and frontend structure and the reported development environment. Backend dependency installation, Django configuration checks, migration verification, backend automated tests, and the frontend production build have been performed in the development environment. However, a complete installation on a clean machine and production deployment still require independent verification.

## 6.1. Prerequisites

The following tools are required to run the project:

| Tool                  | Version or Description                                   |
| --------------------- | -------------------------------------------------------- |
| Python                | 3.11.2 in the reported development environment           |
| Django                | 5.2.17                                                   |
| Node.js               | 24.12.0 in the reported development environment          |
| npm                   | Distributed with Node.js                                 |
| PostgreSQL            | 18.6 in the reported development environment             |
| Django REST Framework | 3.18.1                                                   |
| Simple JWT            | 5.5.1                                                    |
| psycopg               | 3.3.6                                                    |
| Git                   | 2.51.2.windows.1 in the reported development environment |

Exact Python dependency versions are specified in `requirements.txt`. JavaScript dependency versions are specified in `package.json` and `package-lock.json`.

### Required Tools

- Python and pip
- Node.js and npm
- PostgreSQL
- Git
- PowerShell or a similar terminal

## 6.2. Backend Installation and Configuration

### Step 1: Clone the Repository and Navigate to the Backend Directory

First, clone the project repository:

```powershell
git clone https://github.com/SraNasimi/hotel-management-system.git
```

Then navigate to the backend directory:

```powershell
cd hotel-management-system\backend
```

If the project has already been cloned, there is no need to run `git clone` again. Simply navigate to the existing backend directory.

### Step 2: Create a Python Virtual Environment

Create a virtual environment by running:

```powershell
python -m venv venv
```

Activate it:

```powershell
.\venv\Scripts\Activate.ps1
```

After activation, the virtual environment name is usually displayed at the beginning of the terminal prompt.

If PowerShell blocks the activation script, use an appropriate execution policy for the current user or run the commands from another suitable terminal.

### Step 3: Install Backend Dependencies

Backend dependencies are listed in `requirements.txt`.

Install them by running:

```powershell
python -m pip install -r requirements.txt
```

The main dependencies include:

| Package                       | Purpose                                     |
| ----------------------------- | ------------------------------------------- |
| Django                        | Main backend framework                      |
| django-cors-headers           | Cross-Origin Resource Sharing configuration |
| djangorestframework           | REST API implementation                     |
| djangorestframework-simplejwt | JWT-based authentication                    |
| psycopg[binary]               | PostgreSQL connectivity for Python          |
| python-dotenv                 | Loading environment variables from `.env`   |

The exact package versions are recorded in `requirements.txt`.

### Step 4: Configure Backend Environment Variables

The backend root directory contains a sample environment file named `.env.example`.

Create a local `.env` file from the sample by running:

```powershell
Copy-Item .env.example .env
```

Then open `.env` and replace the sample values with values appropriate for your environment.

Example content of `.env.example`:

```dotenv
DB_PASSWORD=your_database_password
SECRET_KEY=replace_with_a_new_django_secret_key
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1
CORS_ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
```

Variable descriptions:

| Variable               | Description                                                                                                                  |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `SECRET_KEY`           | Django secret key; it must be a confidential, randomly generated value.                                                      |
| `DB_PASSWORD`          | PostgreSQL user password; required by the current backend configuration.                                                     |
| `DEBUG`                | Enables or disables Debug mode. The application's default setting is `False`; the development sample file sets it to `True`. |
| `ALLOWED_HOSTS`        | List of permitted Django hosts                                                                                               |
| `CORS_ALLOWED_ORIGINS` | List of permitted Cross-Origin request origins                                                                               |

Both `SECRET_KEY` and `DB_PASSWORD` must be configured. If either variable is missing, Django raises an error while loading its settings.

Replace `SECRET_KEY` with a secure, randomly generated value. Do not use the sample value in a real environment.

The current backend configuration also supports additional security variables:

```dotenv
SECURE_SSL_REDIRECT=False
SECURE_HSTS_SECONDS=0
SESSION_COOKIE_SECURE=False
CSRF_COOKIE_SECURE=False
```

These variables are not included in the current `.env.example` file, but the Django settings can read them from the environment. The values shown above are examples for local development and can be added to `.env` when needed.

In the current configuration, `ALLOWED_HOSTS` must be configured when `DEBUG=False`. Before production deployment, `SECURE_SSL_REDIRECT`, `SESSION_COOKIE_SECURE`, and `CSRF_COOKIE_SECURE` should be enabled after the HTTPS environment has been configured correctly. `SECURE_HSTS_SECONDS` is configurable, but it is not currently enforced as a mandatory production setting.

**Security note:** The `.env` file contains environment-specific and potentially confidential values and must not be committed to the Git repository. The `.env.example` file is intended only to provide the configuration structure and sample values; it must not contain real passwords or secrets.

### Step 5: Create the PostgreSQL Database

Start the PostgreSQL service.

The database configuration defined in `config/settings.py` is:

| Setting         | Value                              |
| --------------- | ---------------------------------- |
| Database Engine | `django.db.backends.postgresql`    |
| Database Name   | `hotel_management`                 |
| Username        | `postgres`                         |
| Password        | `DB_PASSWORD` environment variable |
| Host            | `localhost`                        |
| Port            | `5432`                             |

If the database is created using PostgreSQL tools or pgAdmin, its name must exactly match `hotel_management`.

Example SQL command:

```sql
CREATE DATABASE hotel_management;
```

The PostgreSQL user must also have the required permissions to connect to and operate on this database.

### Step 6: Apply Database Migrations

After configuring the database connection, run the following command from the backend directory:

```powershell
python manage.py migrate
```

This command applies the migrations defined in the Django applications to the configured database.

If successful, the required database tables are created or updated.

To verify that no unapplied migrations remain, run:

```powershell
python manage.py migrate --check
```

### Step 7: Create an Administrator Account

To create the initial Django administrator account, run:

```powershell
python manage.py createsuperuser
```

Enter the required information, such as username, email address, and password.

This account can be used to access Django Admin. Creating an account with this command does not automatically assign the `MANAGER` role in the main application. The user's application role and permissions must be configured and verified according to the system's role structure.

After creating the initial account, its application role must therefore be configured appropriately. Django Admin access alone does not grant the `MANAGER` role in the main application.

### Step 8: Check Django Configuration

To perform an initial configuration check, run:

```powershell
python manage.py check
```

The successful output reported in the development environment was:

```text
System check identified no issues (0 silenced).
```

This command checks for Django system configuration issues but does not independently verify every system integration.

To check whether model changes require new migrations, run:

```powershell
python manage.py makemigrations --check --dry-run
```

The reported output for the current project was:

```text
No changes detected
```

This indicates that no unrecorded model changes requiring new migrations were detected.

### Step 9: Run the Backend Development Server

Start the Django development server by running:

```powershell
python manage.py runserver
```

Default address:

`http://127.0.0.1:8000/`

Project API prefix:

`http://127.0.0.1:8000/api/`

A browser, Postman, or similar tool can be used to inspect and test the API endpoints.

## 6.3. Frontend Installation and Configuration

### Step 1: Navigate to the Frontend Directory

Open a separate PowerShell window and navigate to the frontend directory:

```powershell
cd Desktop\hotel-management-system\frontend
```

If the project was cloned into a different location, adjust the path accordingly.

### Step 2: Configure the API URL

Create the following file in the frontend root directory:

`.env.local`

Example content:

```dotenv
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api
```

This variable specifies the backend API base URL used by the frontend.

The current implementation of `getApiBaseUrl()` behaves as follows:

- If `NEXT_PUBLIC_API_URL` is configured, its value is used after removing trailing slashes.
- If the variable is not configured and the function runs in the browser, the current page protocol and hostname are used with port `8000` to construct the backend API URL.
- If the variable is not configured and the function runs in a Server-Side environment, an error is thrown instructing the developer to configure `NEXT_PUBLIC_API_URL` in `frontend/.env.local`.

**Security note:** Variables prefixed with `NEXT_PUBLIC_` may be visible in browser-side code. Therefore, passwords, private keys, and other confidential information must never be stored in them.

### Step 3: Install Frontend Dependencies

The project includes the following dependency files:

- `package.json`
- `package-lock.json`

Install the dependencies using the lock file:

```powershell
npm ci
```

This command installs the dependencies according to the versions recorded in `package-lock.json`.

### Step 4: Run the Development Server

Start the frontend development server:

```powershell
npm run dev
```

Default frontend address:

`http://localhost:3000`

At this stage, the frontend should be able to communicate with the backend API.

### Step 5: Build the Production Version

To create the frontend production build, run:

```powershell
npm run build
```

If the generated build needs to be run in a Node.js environment, use the following command after the build succeeds:

```powershell
npm run start
```

This command starts the frontend production server.

In the reported development environment, the production build completed successfully, including TypeScript validation. A total of 23 application routes were generated.

A successful build confirms that the build process completed. However, the functionality of all pages, API requests, and system workflows must be tested separately.

## 6.4. Running the Backend and Frontend Together

To run the system locally, open two separate PowerShell windows.

**Window 1 — Backend**

```powershell
cd Desktop\hotel-management-system\backend
.\venv\Scripts\Activate.ps1
python manage.py runserver
```

**Window 2 — Frontend**

```powershell
cd Desktop\hotel-management-system\frontend
npm run dev
```

After both applications start successfully:

| Component   | Address                      |
| ----------- | ---------------------------- |
| Frontend    | `http://localhost:3000`      |
| Backend     | `http://127.0.0.1:8000`      |
| Backend API | `http://127.0.0.1:8000/api/` |

For communication between the two applications to work correctly, the backend CORS configuration must allow the frontend origin.

In development mode, if `CORS_ALLOWED_ORIGINS` is not configured, the two local origins `http://localhost:3000` and `http://127.0.0.1:3000` are allowed by default. In production mode, the default origin list is empty, so trusted frontend origins must be explicitly configured.

## 6.5. Important Production Environment Settings

The current sample project settings are suitable for local development and must be reviewed before public deployment.

The main configurable environment variables include:

| Variable                | Purpose                          |
| ----------------------- | -------------------------------- |
| `SECRET_KEY`            | Django secret key                |
| `DB_PASSWORD`           | Database password                |
| `DEBUG`                 | Debug mode                       |
| `ALLOWED_HOSTS`         | Permitted domains and hosts      |
| `CORS_ALLOWED_ORIGINS`  | Permitted frontend origins       |
| `SECURE_SSL_REDIRECT`   | Redirect HTTP requests to HTTPS  |
| `SECURE_HSTS_SECONDS`   | Configure HSTS duration          |
| `SESSION_COOKIE_SECURE` | Configure secure session cookies |
| `CSRF_COOKIE_SECURE`    | Configure secure CSRF cookies    |
| `NEXT_PUBLIC_API_URL`   | Frontend API base URL            |

The following items must be reviewed before public deployment:

- Use `DEBUG=False`.
- Generate and securely store `SECRET_KEY`.
- Configure `ALLOWED_HOSTS` according to the actual deployment domain.
- Restrict `CORS_ALLOWED_ORIGINS` to trusted origins.
- Enable `SECURE_SSL_REDIRECT` after HTTPS has been configured correctly.
- Enable `SESSION_COOKIE_SECURE` and `CSRF_COOKIE_SECURE`.
- Configure HTTPS and related security settings.
- Store the database password securely.
- Back up the PostgreSQL database.
- Keep environment files and confidential information outside version control.
- Review database and temporary files before distribution.
- Review secure cookie and HTTPS redirect settings according to the deployment architecture.

**Important note about HTTPS and HSTS:** Enable `SECURE_SSL_REDIRECT` and secure cookies only after confirming that HTTPS and the server configuration work correctly. Configure HSTS according to the reliability of the HTTPS setup and the domain policy. Browsers may restrict subsequent HTTP access to a domain based on its HSTS policy.

**Development security check:** Running `python manage.py check --deploy` in the reported development environment produced five security warnings:

- `SECURE_HSTS_SECONDS` is not configured.
- `SECURE_SSL_REDIRECT` is not enabled.
- `SESSION_COOKIE_SECURE` is not enabled.
- `CSRF_COOKIE_SECURE` is not enabled.
- `DEBUG=True`.

These warnings are consistent with the reported development configuration. They do not indicate that local development is unable to run, but they must be reviewed and addressed before public deployment.

## 6.6. Installation and Configuration Verification

The following items have been checked in the reported development environment:

| Item                                                     | Result                            |
| -------------------------------------------------------- | --------------------------------- |
| `requirements.txt` exists                                | Confirmed                         |
| Backend dependencies installed                           | Completed                         |
| Django configuration check using `manage.py check`       | No issues identified              |
| Migration check using `makemigrations --check --dry-run` | No unrecorded changes detected    |
| Applied migration status using `migrate --check`         | No unapplied migrations reported  |
| `package.json` and `package-lock.json` exist             | Confirmed                         |
| Frontend production build                                | Successful                        |
| TypeScript validation during build                       | Successful                        |
| Number of routes generated during build                  | 23                                |
| Backend automated test suite                             | 1,036 tests passed                |
| Backend automated test execution time                    | 1,462.587 seconds                 |
| All application workflows after a fresh installation     | Requires independent verification |

The backend automated test results were:

```text
Found 1036 test(s).
Ran 1036 tests in 1462.587s
OK
Destroying test database for alias 'default'...
```

Additionally, the Django configuration check using `manage.py check` completed without errors, and `makemigrations --check --dry-run` returned `No changes detected`.

These results describe the current development environment. Successful backend tests and frontend builds do not replace manual testing of the main workflows or verification of installation on a new machine.

Likewise, successful development checks do not confirm production deployment readiness or prove that the production security settings are correctly configured.

## 6.7. Remaining Verification Tasks

To ensure that the installation procedure is reproducible, the following tasks must be completed:

1. Perform all installation steps from the beginning on a clean machine.
2. Verify database creation and PostgreSQL user permissions.
3. Confirm that all migrations can be applied to an empty database.
4. Verify that backend and frontend environment variables are loaded correctly.
5. Verify communication between the frontend and backend API.
6. Verify the initial administrator account creation process and assignment of an appropriate application role.
7. Check user access with different roles after installation.
8. Review production security settings.
9. Test the main pages and workflows after a fresh project startup.

**Final status:** This installation and configuration guide reflects the current source code and reported development environment. Development verification, including 1,036 successful backend automated tests and a successful frontend production build, has been completed. However, a complete clean-environment installation, comprehensive manual testing after installation, and production deployment still require independent verification.

---

**Document version:** 1.6

**Last updated:** 2026-12-04

**Document type:** Installation and Configuration

**Project:** Hotel Management System
