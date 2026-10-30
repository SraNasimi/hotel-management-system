# Hotel Management System — Documentation Index

This is the bilingual documentation set for the bachelor’s project, **Hotel Management System**. It was prepared based on the available Django backend and Next.js frontend source code, together with verification results from the development environment.

The documentation covers the project overview, requirements, architecture, modules, user roles, API routes, installation, testing status, user guidance, and the proposed structure of the final academic report.

The current verification results include 496 successful backend automated tests, a Django system check with no reported issues, and a successful frontend production build. These results provide evidence about the development environment but do not independently prove that every feature has been manually tested or that production deployment is complete.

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

### Source Review versus Runtime Verification

This documentation is based on the available source code and verification evidence from the development environment. Reviewing source code alone does not prove that every feature works correctly in the running application.

Similarly, successful automated tests and a production build do not establish that every user workflow has been manually tested or that the application is ready for production deployment. Claims about functionality should be supported by appropriate verification evidence.

### Backend Dependencies and Migrations

The backend dependency manifest, `requirements.txt`, has been created and its installation has been checked successfully.

Django migrations were also successfully applied during backend test execution.

The following items should still be considered during final verification:

- Confirm that `requirements.txt` accurately reflects all backend dependencies.
- Verify the presence and completeness of migrations for all Django applications.
- Test dependency installation in a completely clean environment.
- Verify that migrations can be applied to a newly created database.
- Confirm that the backend can be configured, connected to PostgreSQL, and started using the documented instructions.

Successful migration execution in the test environment does not, by itself, replace independent verification against a fresh database.

### Automated Testing

The backend automated test suite has been executed successfully.

The latest recorded result is:

| Test Result | Value |
|---|---:|
| Total tests | 496 |
| Successful tests | 496 |
| Failed tests | 0 |
| Final status | `OK` |

The Django system check also completed without reporting issues.

These results should be reported as evidence of automated backend testing and configuration checks. They should not be interpreted as proof that every feature has undergone manual testing, that all role permissions have been exhaustively reviewed, or that production behavior has been verified.

Only tests that have actually been executed should be reported as completed or successful.

### Database File

The backend archive contains a file named `db.sqlite3`, while the inspected Django development settings configure PostgreSQL.

Before distributing the project, review the file’s purpose and contents. If it contains real personal data or confidential information, do not distribute it without appropriate review and sanitization. If it is unnecessary for the intended release, exclude it from the distribution package.

### Diagrams and Final Documentation

The following diagrams are planned for a later revision:

- Use Case Diagram
- System Architecture Diagram
- Entity–Relationship Diagram (ERD)
- Sequence Diagrams
- Activity Diagrams

Each diagram should reflect the verified implementation, including the actual data models, user roles, permissions, and workflows.

## Pre-Release Checklist

- [ ] Review the final backend and frontend source code.
- [x] Create the backend dependency manifest and verify dependency installation.
- [x] Execute the backend automated test suite and record 496 successful tests.
- [x] Run the Django system check without reported issues.
- [x] Complete the frontend production build successfully.
- [ ] Verify the complete installation procedure in a clean environment.
- [ ] Verify migrations against a newly created database.
- [ ] Review database configuration and the `db.sqlite3` file.
- [ ] Complete the final review of role permissions and core workflows.
- [ ] Verify documented API routes against the implementation.
- [ ] Prepare the required UML and ERD diagrams.
- [ ] Align the Persian and English documentation.
- [ ] Remove unnecessary confidential information and sensitive data from the release package.
- [ ] Review installation instructions and production environment configuration.
- [ ] Complete the final academic report and defense materials.

**Document status:** The documentation index has been updated to reflect the current implementation and verification results. Diagram preparation, clean-environment installation verification, final documentation review, and release preparation remain outstanding.