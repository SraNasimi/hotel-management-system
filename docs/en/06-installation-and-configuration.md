# 6. Installation and Configuration

> **Documentation status:** This guide is based on the project information currently available. The supplied backend archive did not include an authoritative dependency manifest or migration files. A fully reproducible clean installation has therefore not yet been verified.

## 6.1. Prerequisites

The following tools are required to set up the project:

- Python compatible with the Django version used by the project
- Node.js and npm compatible with the project's Next.js version
- PostgreSQL
- Git, if the project is being obtained from a repository

The exact Python version and backend package versions must be obtained from the original development environment or authoritative project files. They should not be guessed.

## 6.2. Backend Setup

1. Open the backend directory.

2. Create and activate a Python virtual environment.

3. Install backend dependencies using the project's authoritative dependency manifest. Files such as `requirements.txt` or `pyproject.toml` must be recovered from the original development environment or otherwise prepared and verified. Until then, the complete dependency installation procedure remains unconfirmed.

4. Configure the required environment variables. The following are examples of known variables:

   ```dotenv
   SECRET_KEY=replace-with-a-long-random-secret
   DEBUG=False
   DB_PASSWORD=replace-with-local-postgres-password
   ```

   Replace these sample values with secure, environment-specific values. Confirm that the project's actual configuration loads environment variables in the expected way.

5. Start PostgreSQL and create the `hotel_management` database with a database user that has appropriate permissions. The reported configuration points to `localhost`, port `5432`, and the username `postgres`. Confirm these settings against the local environment.

6. Verify that the project's migrations are present and complete. After restoring the authoritative migration files and confirming the database connection, run the following command in a development environment:

   ```bash
   python manage.py migrate
   ```

7. If required, create an administrator account according to the project's initial setup policy:

   ```bash
   python manage.py createsuperuser
   ```

8. Start the local backend:

   ```bash
   python manage.py runserver
   ```

   The default Django development address is usually `http://127.0.0.1:8000/`. A successful server startup alone does not prove that the database schema is complete or that all API endpoints work correctly.

## 6.3. Frontend Setup

1. Open the frontend directory.

2. Configure `NEXT_PUBLIC_API_URL` to match the backend API base URL and the frontend's actual endpoint construction. For example:

   ```dotenv
   NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api
   ```

   This is a sample value and must be verified against the source code and target environment.

3. Install dependencies. If `package-lock.json` exists and is consistent with `package.json`, run:

   ```bash
   npm ci
   ```

   Otherwise, review the dependency files and determine the appropriate installation procedure first.

4. Start the frontend development server:

   ```bash
   npm run dev
   ```

   The usual local development address is `http://localhost:3000`.

5. Check the production build:

   ```bash
   npm run build
   ```

   Confirm that the command completes successfully. A successful build does not, by itself, verify every page or the complete integration with the backend API.

## 6.4. Security and Environment Notes

- Do not commit `SECRET_KEY`, database passwords, access tokens, or other confidential values to the source repository.
- Keep `DEBUG=False` in environments accessible to other people.
- Configure `ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS` deliberately for the deployment environment. Development addresses such as `localhost` and `127.0.0.1` are not sufficient for every deployment.
- Next.js variables prefixed with `NEXT_PUBLIC_` may be exposed to client-side code. Never place secrets in these variables.
- Review the contents of the supplied `db.sqlite3` file before copying or distributing it, to avoid unintentionally exposing sensitive information or real data.
- Back up the database and required project data according to the project's backup policy.
- Document and test backend dependencies, migrations, initial account creation, and production configuration before deployment.

## 6.5. Items Required to Complete the Guide

Before claiming that the project can be installed reproducibly from a clean environment, complete the following checks:

1. Recover and verify the backend dependency manifest and required package versions.
2. Confirm the presence and completeness of migrations for all Django applications.
3. Verify how environment variables are loaded.
4. Confirm PostgreSQL connection settings and database creation steps.
5. Successfully execute migrations and the required administrator setup.
6. Start both frontend and backend and verify API communication.
7. Complete a frontend production build and run the essential post-installation tests.

**Final status:** This is an initial installation and configuration guide. Independent installation from the supplied archive remains unverified until the missing files are restored and the complete setup procedure succeeds.