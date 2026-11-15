# Hotel Management System — Documentation

This directory contains the bilingual documentation for the Hotel Management System bachelor's project.

## Documentation Languages

The documentation is available in two languages:

- **Persian:** [fa/README.md](fa/README.md)
- **English:** [en/README.md](en/README.md)

Each language directory contains nine documents covering the project overview, requirements, architecture, modules and roles, API reference, installation and configuration, testing and known gaps, user guide outline, and final report outline.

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

The Persian and English documentation has been reviewed and aligned with the current project structure, implemented features, business rules, and technical verification results.

The final technical validation in the development environment produced the following results:

- **Backend tests:** All 949 tests passed in 1355.209 seconds.
- **Django system check:** `python manage.py check` completed with no issues.
- **Migration consistency:** `python manage.py makemigrations --check --dry-run` reported `No changes detected`.
- **Unapplied migrations:** `python manage.py migrate --check` completed without errors.
- **Frontend production build:** Completed successfully; TypeScript checks passed and 23 routes were generated.
- **Security and permissions review:** All 17 backend modules were reviewed.
- **Manual authentication tests:** The main login, logout, and session-management scenarios passed.

### Remaining Verification

Some end-to-end manual test evidence still needs to be completed and recorded:

- Guest workflows using room QR Codes
- Active and History categorization in the Purchasing module
- Role-based access scenarios

The employee activation-code reissue feature for employees who have not yet activated their accounts is also deferred.

### Production Deployment Configuration

Running `python manage.py check --deploy` reported five warnings in the current development configuration:

- `security.W004`: `SECURE_HSTS_SECONDS` is not configured.
- `security.W008`: `SECURE_SSL_REDIRECT` is not enabled.
- `security.W012`: `SESSION_COOKIE_SECURE` is not enabled.
- `security.W016`: `CSRF_COOKIE_SECURE` is not enabled.
- `security.W018`: `DEBUG` is enabled.

These settings must be configured for the target production environment, considering HTTPS, the domain, server, and deployment infrastructure. Successful development validation does not by itself establish production readiness.

The documentation must continue to reflect the actual source code and verified application behavior. Historical results and pending manual verification must remain clearly distinguished.

## Planned Diagrams and Materials

The following materials are planned for completion and inclusion in the technical documentation and final project report:

- Use Case Diagrams
- System Architecture Diagram
- Entity–Relationship Diagram (ERD)
- Sequence Diagrams
- Activity Diagrams
- Screenshots of the actual application interfaces

All diagrams and screenshots must be based on the actual implementation and verified system behavior. Confidential information and real personal data must be excluded from screenshots and examples.

## Main Project README

For the overall project introduction, technology stack, prerequisites, installation instructions, development commands, and application setup, refer to the main `README.md` in the project root.

- **Persian:** [README.fa.md](README.fa.md)