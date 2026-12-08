# Hotel Management System — Documentation

This directory contains the bilingual documentation for the Hotel Management System bachelor's project. It covers the project structure, requirements, architecture, modules, user roles, APIs, installation and configuration, testing results, known limitations, and proposed outlines for the user guide and final report.

## Documentation Languages

The documentation is available in two languages:

- **Persian:** [fa/README.md](fa/README.md)
- **English:** [en/README.md](en/README.md)

Each language directory contains nine documents covering:

1. Project overview
2. Requirements
3. System architecture
4. Modules and user roles
5. API reference
6. Installation and configuration
7. Testing status and known gaps
8. User guide outline
9. Final report outline

## Documentation Structure

```text
docs/
├── README.md
├── fa/
│   ├── README.md
│   ├── 01-project-overview.md
│   ├── 02-requirements.md
│   ├── 03-architecture.md
│   ├── 04-modules-and-roles.md
│   ├── 05-api-reference.md
│   ├── 06-installation-and-configuration.md
│   ├── 07-testing-and-known-gaps.md
│   ├── 08-user-guide-outline.md
│   └── 09-final-report-outline.md
└── en/
    ├── README.md
    ├── 01-project-overview.md
    ├── 02-requirements.md
    ├── 03-architecture.md
    ├── 04-modules-and-roles.md
    ├── 05-api-reference.md
    ├── 06-installation-and-configuration.md
    ├── 07-testing-and-known-gaps.md
    ├── 08-user-guide-outline.md
    └── 09-final-report-outline.md
```

## Documentation Status and Technical Validation

The Persian and English documentation is being reviewed and aligned with the current project structure, implemented features, business rules, and verified technical results. The documentation should remain consistent with the actual source code and confirmed application behavior.

The latest confirmed technical validation results in the development environment are:

- **Backend automated tests:** All 1036 tests passed in the latest full run, which completed in 1462.587 seconds with the final result `OK`.
- **Django system check:** `python manage.py check` completed with no issues.
- **Migration consistency:** `python manage.py makemigrations --check --dry-run` reported `No changes detected`.
- **Unapplied migrations:** `python manage.py migrate --check` completed without errors.
- **Frontend production build:** `npm run build` completed successfully. Compilation, TypeScript checks, and generation of all 23 routes succeeded.
- **Backend security and permissions review:** Security and permission behavior across 17 backend modules was reviewed.
- **Manual authentication tests:** The recorded login, logout, and session-management scenarios passed.

Successful frontend compilation does not imply that a separate automated frontend test suite has been verified. No such passing test result is currently confirmed.

### Existing Manual Test Evidence and Remaining Verification

Some application workflows have already been tested manually. However, comprehensive end-to-end verification and evidence collection remain necessary for several modules.

**Existing evidence:**

- In the guest QR workflow, opening a room QR Code, submitting a guest request, and transitioning the request through `PENDING`, `IN_PROGRESS`, and `COMPLETED` were tested. The response to an attempt to submit a duplicate review was also checked.
- In the Purchasing module, practical tests covered creating, approving, rejecting, and completing purchase requests. For example, Tissue Box request #15 moved from `PENDING` to `APPROVED` and then `COMPLETED`. Water Bottle request #17 was rejected, while request #18 was completed.
- Purchasing requests are categorized as follows:
  - **Active:** `PENDING` and `APPROVED` requests.
  - **History:** `COMPLETED` and `REJECTED` requests.

**Remaining verification:**

- Complete the comprehensive manual QR guest workflow tests, including valid, invalid, and inactive-room QR Codes, guest request submission and tracking, and review submission.
- Complete the comprehensive manual review of Purchasing, including the Active and History sections.
- Complete and record role-based access tests for important application workflows.
- Complete comprehensive manual testing of the remaining modules: Maintenance, Assets, Tasks, Inventory, Expenses, Employees, Reviews, Timeline, and Notifications.
- Record final evidence for important workflows before project delivery.

Existing practical evidence for selected scenarios must not be confused with completion of comprehensive manual testing for an entire module. Automated backend tests also do not replace end-to-end manual testing.

### Production Deployment Configuration

Running `python manage.py check --deploy` reported five warnings related to the current deployment configuration:

| Warning | Description |
|---|---|
| `security.W004` | `SECURE_HSTS_SECONDS` is not configured. |
| `security.W008` | `SECURE_SSL_REDIRECT` is not enabled. |
| `security.W012` | `SESSION_COOKIE_SECURE` is not enabled. |
| `security.W016` | `CSRF_COOKIE_SECURE` is not enabled. |
| `security.W018` | `DEBUG=True` is enabled. |

These settings must be reviewed and configured before deployment, considering the target domain, HTTPS configuration, server, reverse proxy, and deployment infrastructure. HSTS, HTTPS redirection, secure cookies, and disabling DEBUG must be handled appropriately for the actual production environment.

Local development settings should not be changed without considering the deployment requirements. Successful tests and frontend compilation alone do not establish that the application is ready for public production deployment.

### Incomplete or Deferred Features

Initial employee account activation using an activation code has been implemented. Account activation and deactivation functionality for employees with associated user accounts is also implemented.

However, reissuing an activation code to employees who have not yet activated their accounts is not supported in the current version and remains a deferred enhancement.

## Planned Diagrams and Additional Materials

The following materials are planned for completion and inclusion in the technical documentation and final project report:

- Use Case Diagrams
- System Architecture Diagram
- Entity–Relationship Diagram (ERD)
- Sequence Diagrams
- Activity Diagrams
- Screenshots of the actual application interfaces

All diagrams must reflect the actual source code, database structure, and implemented workflows. Screenshots must be taken from the running application and must not expose confidential information, passwords, security keys, or real personal data.

## Main Project README

For the overall project introduction, technology stack, prerequisites, installation instructions, development commands, and application setup, refer to the main `README.md` in the project root.

---

**Document status:** Main documentation directory guide; review and completion of the Persian and English documents are still in progress.

**Last updated:** 2026-12-08