# 9. Proposed Bachelor’s Project Report Structure

This document presents the proposed structure of the final bachelor’s project report for the **Hotel Management System**. The final structure must be aligned with the university’s official template and the supervisor’s requirements.

## 9.1 Front Matter

- Persian title page
- English title page
- Declaration and approval pages, if required
- Dedication and acknowledgements, if applicable
- Persian abstract and keywords
- English abstract and keywords
- Table of contents
- List of figures and tables
- List of abbreviations and technical terms, if needed

## 9.2 Chapter 1: Introduction

1. Introduction
2. Problem statement
3. Significance and motivation
4. Main and secondary objectives
5. Project scope and limitations
6. Project methodology
7. Organization of the report

This chapter should explain the problem addressed by the system, the project objectives, and the scope of the implemented version.

## 9.3 Chapter 2: Theoretical Background and Technologies

1. Introduction to hotel management systems
2. Review of comparable solutions and credible sources
3. Django and Django REST Framework
4. Next.js, React, and TypeScript
5. PostgreSQL and object-relational mapping (ORM)
6. REST API architecture and JSON Web Token (JWT)-based authentication
7. Chapter summary

This chapter must be supported by credible and retrievable academic and technical sources. Technologies that are not used in the project must not be presented as implemented components.

## 9.4 Chapter 3: Requirements Analysis

1. Identification of stakeholders and user roles
2. Functional requirements
3. Non-functional requirements
4. Business rules
5. Use cases
6. Textual descriptions of key use cases
7. Chapter summary

The main system roles are:

- Manager
- Reception
- Housekeeping
- Maintenance
- Inventory

Each role must be described according to its actual implemented permissions and access restrictions.

The Use Case diagram will be added after the system diagrams are completed.

## 9.5 Chapter 4: System Design

1. Overall system architecture
2. Module design and relationships between modules
3. Database design and entity–relationship diagram (ERD)
4. API design
5. Sequence and activity diagrams
6. User interface design and role-based access structure
7. Security considerations and access control
8. Chapter summary

The architecture diagram, ERD, and other UML diagrams must be prepared based on the actual source code, database structure, and implemented workflows.

## 9.6 Chapter 5: Implementation

1. Overall project structure
2. Backend implementation using Django and Django REST Framework
3. Frontend implementation using Next.js, React, and TypeScript
4. Authentication and authorization
5. Implementation of the main system modules
6. Selected workflows illustrated with screenshots from the running application
7. Chapter summary

The main modules to be discussed include:

- Authentication and user management
- Room and guest management
- Reservation management
- Housekeeping
- Maintenance
- Asset management
- Inventory and food inventory
- Purchasing
- Expense management
- Employee management
- Task management
- Reviews and feedback
- Notifications
- Hotel activity timeline
- Guest requests through room-specific QR Codes

All descriptions must reflect the actual source code and verified application behavior. Screenshots must be captured from the running application, with confidential information excluded.

## 9.7 Chapter 6: Testing and Evaluation

1. Test environment and methodology
2. Functional testing of modules
3. Role-based permission testing
4. Testing reservation rules and room-status transitions
5. Testing authentication and error handling
6. Presentation of test results
7. Observed defects and completed fixes
8. Testing limitations and unverified areas
9. Chapter summary

### Available Testing Evidence

Based on the final test execution and reviews performed in the development environment, the confirmed project evidence includes:

- **Backend automated tests:** The latest complete backend test run passed all 949 tests. The recorded execution time was 1355.209 seconds, and the final result was `OK`.
- **Django system check:** `python manage.py check` completed without reporting any issues.
- **Migration change check:** `python manage.py makemigrations --check --dry-run` returned `No changes detected`.
- **Unapplied migration check:** `python manage.py migrate --check` completed without errors.
- **Frontend production build:** `npm run build` completed successfully. Compilation and TypeScript checks passed, and 23 application routes were generated.
- **Authentication and session-management manual tests:** The previously documented scenarios passed.
- **Backend security review:** A review of permissions and security-related implementation across 17 backend modules was completed.
- **Deployment configuration review:** `python manage.py check --deploy` reported five warnings related to production environment settings. These must be reviewed and configured appropriately before actual deployment.

### Manual Authentication Test Scenarios

The documented manual authentication tests include:

- Rejection of login attempts with an incorrect username or password
- Successful access-token refresh when the access token is removed and the refresh token remains valid
- Remaining on the login page after logout and browser Back navigation
- Removal of both access and refresh tokens after logout
- Redirection to the login page when directly accessing the dashboard after logout

### Deployment Configuration Warnings

The `python manage.py check --deploy` command reported the following five warnings:

| Warning code | Description |
|---|---|
| `security.W004` | `SECURE_HSTS_SECONDS` is not configured |
| `security.W008` | `SECURE_SSL_REDIRECT` is not enabled |
| `security.W012` | `SESSION_COOKIE_SECURE` is not enabled |
| `security.W016` | `CSRF_COOKIE_SECURE` is not enabled |
| `security.W018` | `DEBUG=True` |

These warnings concern production security settings. Before actual deployment, HTTPS and the target server and proxy configuration must be established. HSTS, HTTPS redirection, secure cookies, and disabling DEBUG must then be configured appropriately for the final environment. Local development settings should not be changed without first considering the deployment requirements.

### Remaining Testing Activities

The guest QR Code workflow and the Active/History categorization in the Purchasing module have been implemented. However, end-to-end manual test evidence for these workflows must still be recorded before final delivery.

The following activities also remain necessary to complete the evaluation and prepare the final delivery:

- Recording end-to-end manual test evidence for the guest QR Code workflow, including service requests and review submission
- Recording test evidence for the Active and History sections in Purchasing
- Completing the review and recording evidence of role-based access behavior in important workflows
- Reviewing and completing security settings for the final deployment environment
- Preparing the final architecture, database, and UML diagrams and adding actual application screenshots to the report

**Testing limitations:** Passing the 949 backend automated tests and completing the documented reviews do not, by themselves, verify every manual workflow, every security requirement, or system behavior in the actual deployment environment. An independent frontend automated test suite has not been confirmed in the available evidence. Deployment-related security warnings must also be reviewed according to the target environment.

Testing results must be presented with their environment, methodology, and supporting evidence. Tests that have not been executed must not be reported as successful.

## 9.8 Chapter 7: Conclusion and Future Work

1. Summary of project achievements
2. Evaluation of objective completion based on evidence
3. Limitations of the current system version
4. Recommendations for future development

This chapter must distinguish implemented functionality from proposed future improvements.

Depending on the final project status, the following items may be discussed:

- Completing end-to-end testing of the room-specific guest QR Code workflow for service requests and reviews, and recording the supporting evidence
- Completing the review and recording test evidence for the Active and History categorization in the Purchasing module
- Reviewing and implementing a process for reissuing activation codes to employees who have not yet activated their accounts
- Completing security configuration for the final deployment environment
- Extending reporting, data analysis, and user-experience capabilities, if required and within the project scope

Initial employee account activation through an activation code, as well as activation and deactivation of employees who already have linked accounts, are implemented. Reissuing activation codes for employees who have not yet activated their accounts is not currently supported.

Features implemented in the current version must not be described as unimplemented. Conversely, features whose development or testing is not complete must not be reported as verified functionality.

## 9.9 References and Appendices

### References

- Academic books and resources related to the project topic
- Credible and retrievable research papers
- Official documentation for the technologies used
- References related to the analysis, design, and development of hotel management systems
- A consistent citation style throughout the report

### Appendices

- Installation and configuration guide
- API reference
- Test cases and recorded test results
- Screenshots of important application pages
- Final architecture, UML, and database diagrams
- Sample API requests and responses, if needed
- Glossary of technical terms
- Other relevant technical documentation

## 9.10 Writing and Documentation Standards

- Every figure and table must have a number, descriptive caption, and appropriate reference in the text.
- Technical descriptions and claims must match the actual project implementation.
- Avoid claims about functionality, security, or performance that have not been implemented or verified.
- All references must be credible, retrievable, and cited consistently.
- Introduce key technical terms alongside their Persian equivalents at first use in the Persian report.
- Use consistent formatting for numbers, dates, measurement units, and monetary values.
- Use consistent names for technologies, modules, and user roles across all chapters.
- Do not include passwords, secret keys, confidential information, or real personal data in the report or screenshots.
- Prepare the final report after the remaining manual tests, documentation review, and final diagrams are completed.

**Document status:** Proposed structure of the final bachelor’s project report. Detailed chapter content, diagrams, references, and appendices will be completed in later stages.

**Document version:** 1.3

**Last updated:** 2026-11-15