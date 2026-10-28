# Hotel Management System — Documentation Index

This is the initial bilingual documentation set for the bachelor’s project, **Hotel Management System**. It was prepared based on the available source archives for the Django backend and Next.js frontend.

The documentation covers the project overview, requirements, architecture, modules, user roles, API routes, installation, testing status, user guidance, and proposed structure of the final academic report.

UML and ERD diagrams are intentionally deferred to a later revision.

## Documents

1. `01-project-overview.md` — project overview, problem statement, objectives, and scope
2. `02-requirements.md` — source-derived functional and non-functional requirements
3. `03-architecture.md` — system architecture and technology stack
4. `04-modules-and-roles.md` — backend modules and user roles
5. `05-api-reference.md` — initial API route reference
6. `06-installation-and-configuration.md` — installation and environment configuration
7. `07-testing-and-known-gaps.md` — testing status, limitations, and outstanding verification items
8. `08-user-guide-outline.md` — proposed user-manual structure
9. `09-final-report-outline.md` — proposed structure of the final bachelor’s project report

The Persian and English versions should remain consistent in terminology, structure, and descriptions of implemented functionality.

## Accuracy and Security Notes

### Source review versus runtime verification

This documentation is a source-based draft. Reviewing source code alone does not prove that every feature works correctly in the running application or has passed the required tests. Claims about functionality should be supported by appropriate verification evidence.

### Backend archive

The submitted backend archive did not contain migration files or a Python dependency manifest. These items should be checked and addressed before the project is distributed or evaluated.

Recommended checks include:

- Verify the migration status of each Django application.
- Confirm that the required Python dependencies are documented in a file such as `requirements.txt` or an equivalent configuration file.
- Test dependency installation in a clean environment.
- Verify that the backend can be configured and started using the documented instructions.

The absence of these files from the submitted archive does not necessarily mean they are absent from the original development environment.

### Automated testing

The inspected `tests.py` files contained Django’s placeholder test scaffold rather than substantial application-specific tests. Functional tests should be added and executed for core modules, role permissions, authentication, error handling, and important business rules.

Only tests that have actually been executed should be reported as completed or successful.

### Database file

The backend archive contains a file named `db.sqlite3`, while the inspected Django settings configure PostgreSQL.

Before distributing the project, review the file’s purpose and contents. If it contains real personal data or confidential information, do not distribute it without appropriate review and sanitization. If it is unnecessary for the intended release, exclude it from the distribution package.

### Diagrams and final documentation

The following diagrams are planned for a later revision:

- Use Case diagram
- System architecture diagram
- Entity–Relationship Diagram (ERD)
- Sequence diagrams
- Activity diagrams

Each diagram should reflect the verified implementation, including the actual data models, user roles, permissions, and workflows.

## Pre-Release Checklist

- [ ] Review the final backend and frontend source code.
- [ ] Verify database migrations and Python dependencies.
- [ ] Review database configuration and the `db.sqlite3` file.
- [ ] Add and execute functional and role-permission tests.
- [ ] Verify the documented API routes and core workflows.
- [ ] Prepare the required UML and ERD diagrams.
- [ ] Align the Persian and English documentation.
- [ ] Remove unnecessary confidential information and sensitive data from the release package.
- [ ] Verify the installation instructions in a clean environment.
- [ ] Complete the final academic report and defense materials.

**Document status:** Initial documentation draft. Further verification, testing, and diagram preparation are required before final release.
