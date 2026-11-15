# English Documentation — Hotel Management System

This directory contains the English documentation for the Hotel Management System bachelor's project. The purpose of these documents is to introduce the project, describe its requirements and architecture, explain its modules and user roles, provide API information, and document installation, testing, and system usage.

## Documentation Index

| File | Description |
|---|---|
| [01-project-overview.md](01-project-overview.md) | Project introduction, objectives, scope, and main features |
| [02-requirements.md](02-requirements.md) | Functional and non-functional requirements |
| [03-architecture.md](03-architecture.md) | System architecture and technologies used |
| [04-modules-and-roles.md](04-modules-and-roles.md) | Application modules, user roles, and access permissions |
| [05-api-reference.md](05-api-reference.md) | API reference and available endpoints |
| [06-installation-and-configuration.md](06-installation-and-configuration.md) | Prerequisites, installation, and configuration |
| [07-testing-and-known-gaps.md](07-testing-and-known-gaps.md) | Testing status, verification results, and known limitations |
| [08-user-guide-outline.md](08-user-guide-outline.md) | Outline of the system user guide |
| [09-final-report-outline.md](09-final-report-outline.md) | Proposed structure of the final bachelor's project report |

## Recommended Reading Order

To become familiar with the project, the following reading order is recommended:

1. Start with the project overview and requirements.
2. Continue with the system architecture, modules, and user roles.
3. Review the API reference to understand backend communication.
4. Follow the installation and configuration guide to set up the project.
5. Read the testing status and known gaps.
6. Finally, refer to the user guide outline and final report outline.

## Documentation Status and Validation

The Persian and English project documentation has been reviewed and aligned with the current source-code structure, implemented features, business rules, and technical verification results.

The final technical validation in the development environment produced the following results:

- **Backend tests:** All 949 tests passed in 1355.209 seconds.
- **Django system check:** `python manage.py check` completed with no issues.
- **Migration consistency:** `python manage.py makemigrations --check --dry-run` reported `No changes detected`.
- **Unapplied migrations:** `python manage.py migrate --check` completed without errors.
- **Frontend production build:** Completed successfully; TypeScript checks passed and 23 routes were generated.
- **Security and permissions review:** All 17 backend modules were reviewed.
- **Manual authentication tests:** The main login, logout, and session-management scenarios were tested successfully.

Despite the successful automated checks, end-to-end manual test evidence for some workflows still needs to be completed and recorded. These include the guest QR Code workflow, the Active and History sections of the Purchasing module, and role-based access scenarios.

### Deployment Configuration Status

Running `python manage.py check --deploy` reported five warnings related to the current development configuration:

- `security.W004`: `SECURE_HSTS_SECONDS` is not configured.
- `security.W008`: `SECURE_SSL_REDIRECT` is not enabled.
- `security.W012`: `SESSION_COOKIE_SECURE` is not enabled.
- `security.W016`: `CSRF_COOKIE_SECURE` is not enabled.
- `security.W018`: `DEBUG` is enabled.

These settings must be configured appropriately for the target production environment, considering the domain, HTTPS setup, server, and deployment infrastructure. Therefore, successful tests and a production frontend build alone do not mean that the application is ready for public deployment.

## Planned Diagrams and Screenshots

The following materials are planned to complete the documentation and final report:

- Use Case Diagrams
- System Architecture Diagram
- Entity–Relationship Diagram (ERD)
- Sequence Diagrams
- Activity Diagrams
- Screenshots of the actual application interfaces

All diagrams and screenshots must be prepared based on the source code, database structure, and actual system behavior.

## Persian Documentation

For the Persian version of the project documentation, refer to the [Persian Documentation Index](../fa/README.md).