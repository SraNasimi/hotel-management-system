# English Documentation — Hotel Management System

This directory contains the English documentation for the Hotel Management System bachelor's project. The documents introduce the project, describe its requirements and architecture, explain its modules and user roles, provide API information, and document installation, testing, and system usage.

## Documentation Index

| File                                                                         | Description                                                 |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------- |
| [01-project-overview.md](01-project-overview.md)                             | Project introduction, objectives, scope, and main features  |
| [02-requirements.md](02-requirements.md)                                     | Functional and non-functional requirements                  |
| [03-architecture.md](03-architecture.md)                                     | System architecture and technologies used                   |
| [04-modules-and-roles.md](04-modules-and-roles.md)                           | Application modules, user roles, and access permissions     |
| [05-api-reference.md](05-api-reference.md)                                   | API reference and available endpoints                       |
| [06-installation-and-configuration.md](06-installation-and-configuration.md) | Prerequisites, installation, and configuration              |
| [07-testing-and-known-gaps.md](07-testing-and-known-gaps.md)                 | Testing status, verification results, and known limitations |
| [08-user-guide-outline.md](08-user-guide-outline.md)                         | Outline of the system user guide                            |
| [09-final-report-outline.md](09-final-report-outline.md)                     | Proposed structure of the final bachelor's project report   |

## Recommended Reading Order

To become familiar with the project, the following reading order is recommended:

1. Start with the project overview and requirements.
2. Continue with the system architecture, modules, and user roles.
3. Review the API reference to understand backend communication.
4. Follow the installation and configuration guide to set up the project.
5. Read the testing status and known gaps.
6. Finally, refer to the user guide outline and final report outline.

## Documentation Status and Technical Validation

The Persian and English documentation is undergoing a final review to ensure consistency with the current source code, implemented features, business rules, and verified application behavior.

The latest confirmed technical verification in the development environment was performed on **2026-12-04** and produced the following results:

- **Backend automated tests:** All 1,033 tests passed in 1,186.032 seconds. The final result was `OK`, and the test database was successfully destroyed.
- **Django system check:** `python manage.py check` completed without reporting any issues.
- **Migration consistency:** `python manage.py makemigrations --check --dry-run` reported `No changes detected`.
- **Unapplied migrations:** `python manage.py migrate --check` completed without errors or unapplied migrations.
- **Frontend production build:** `npm run build` completed successfully using Next.js 16.3.6. Compilation and TypeScript checks passed, and all 23 application routes were generated, including the dynamic routes `/guest/room/[roomId]` and `/rooms/[id]`.
- **Backend security and permissions review:** A review of security-related implementation and permissions across 17 backend modules was completed.
- **Manual authentication tests:** Five documented scenarios covering incorrect-password rejection, access-token renewal, logout behavior, token removal, and dashboard protection after logout passed.
- **Employee and guest field validation:** Migrations for phone-number and national-ID validation were created and applied successfully.
- **Deployment configuration:** `python manage.py check --deploy` reported five warnings related to production security settings. These must be reviewed and configured appropriately for the target deployment environment.

### Employee and Guest Field Validation

The validated field rules are:

| Field        | Rule                                      |
| ------------ | ----------------------------------------- |
| Phone number | Exactly 11 digits                         |
| National ID  | Optional; exactly 10 digits when provided |

The corresponding migration files are:

```text
employees/migrations/0009_alter_employee_national_id_alter_employee_phone.py

guests/migrations/0002_alter_guest_national_id_alter_guest_phone.py
```

Both migrations were successfully applied. The `sqlmigrate` output indicated a `no-op` database operation. Therefore, these migrations updated validation rules without changing the database schema or existing database records.

The migration checks also completed successfully:

- `python manage.py makemigrations --check --dry-run` reported `No changes detected`.
- `python manage.py migrate --check` completed without errors or unapplied migrations.

### Manual Testing Status and Remaining Work

Automated test results and successful builds do not replace end-to-end manual testing. Some workflows have initial practical testing evidence, but comprehensive review and final evidence recording are still required.

- **Purchasing:** Practical evidence exists for creating, approving, rejecting, and completing requests, as well as separating Active and History records. Comprehensive scenario and permission testing, along with final evidence recording, remains outstanding.
- **Guest QR workflow:** Parts of the room-viewing, request-submission, request-status, and review workflows have been manually tested. Comprehensive QR scenario testing and final evidence recording are still required.
- **Remaining comprehensive manual reviews:** The following modules still require further manual review: Maintenance, Assets, Tasks, Inventory, Purchasing, Expenses, Employees, Reviews, Timeline, and Notifications.

During the guest QR test, the QR Code for Room 104 opened the corresponding room page. A guest request successfully progressed through `PENDING`, `IN_PROGRESS`, and `COMPLETED`, and review submission and duplicate-review restriction were checked. However, the request description displayed `Room 4` even though the backend room number was 104. This discrepancy requires investigation.

The Purchasing workflow also has initial practical evidence. Request #15 for Tissue Box progressed from `PENDING` to `APPROVED` and then `COMPLETED`; Water Bottle request #17 was rejected, and request #18 was completed.

The Purchasing sections use the following status categories:

| Section | Request statuses           |
| ------- | -------------------------- |
| Active  | `PENDING` and `APPROVED`   |
| History | `COMPLETED` and `REJECTED` |

History records are retained; they are not deleted when requests move out of the Active section.

These results must be updated after the remaining manual tests are completed and supporting evidence is recorded. Workflows that have not been fully verified must not be reported as completely tested.

An independent frontend automated test suite has not been confirmed in the available evidence. The successful production build confirms that the frontend can be compiled, but it does not verify every page, interaction, or user workflow.

### Deployment Configuration Status

The latest recorded execution of:

```bash
python manage.py check --deploy
```

reported five warnings related to production security configuration:

- `security.W004`: `SECURE_HSTS_SECONDS` is not configured.
- `security.W008`: `SECURE_SSL_REDIRECT` is not enabled.
- `security.W012`: `SESSION_COOKIE_SECURE` is not enabled.
- `security.W016`: `CSRF_COOKIE_SECURE` is not enabled.
- `security.W018`: `DEBUG=True`.

These warnings do not indicate that the application cannot run in the development environment. However, the settings must be configured appropriately before public deployment.

The final configuration should take into account:

- The production domain and HTTPS certificate
- HTTPS redirection and HSTS configuration
- Server and reverse-proxy settings
- Secure session and CSRF cookies
- Disabling `DEBUG` in the production environment

Development settings should not be changed without considering the requirements of the target deployment infrastructure. After the production configuration is applied, `python manage.py check --deploy` should be executed again.

Successful backend tests and a production frontend build alone do not mean that the application is ready for public deployment.

## Planned Diagrams and Screenshots

The following materials are planned to complete the documentation and final report:

- Use Case Diagrams
- System Architecture Diagram
- Entity–Relationship Diagram (ERD)
- Sequence Diagrams
- Activity Diagrams
- Screenshots of the actual application interfaces

All diagrams and screenshots must be prepared based on the source code, database structure, and actual system behavior. Screenshots must not expose passwords, secret keys, confidential information, or real personal data.

## Persian Documentation

For the Persian version of the project documentation, refer to the [Persian Documentation Index](../fa/README.md).

---

**Documentation status:** Under final review. Content alignment, diagrams, screenshots, and remaining comprehensive manual verification are pending.

**Document version:** 1.1

**Last updated:** 2026-12-04
