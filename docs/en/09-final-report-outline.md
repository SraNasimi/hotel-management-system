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

This chapter should explain the problem addressed by the system, the project objectives, and the scope of the current version.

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

The Use Case diagram will be added when the system diagrams are completed.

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

The currently documented testing evidence includes:

- Backend automated test suite: 496 tests passed
- Django system check: no issues reported
- Frontend production build: successful
- Manual testing of main workflows: reported as completed during project testing

**Known issue:** After logging out, using the browser Back button may display the dashboard and an authentication error instead of redirecting the user to the login page. This issue must be fixed and retested before final delivery.

Testing results must be presented with their environment, methodology, and supporting evidence. The automated test count alone does not prove that every manual workflow, security requirement, or production deployment scenario has been verified.

Tests that have not been executed must not be reported as successful.

## 9.8 Chapter 7: Conclusion and Future Work

1. Summary of project achievements
2. Evaluation of objective completion based on evidence
3. Limitations of the current system version
4. Recommendations for future development

Depending on the final project status, the following items should be discussed as limitations or future improvements:

- Completing the guest QR Code workflow for room-specific service requests and reviews
- Completing the Active and History categorization in the Purchasing module
- Reviewing and potentially implementing employee account reactivation in a future version
- Completing the final security and access-control review
- Fixing the logout and browser Back navigation issue

Features intentionally deferred to a future version must not be presented as completed functionality.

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
- Prepare the final report after testing, documentation review, and completion of the final diagrams.

**Document status:** Proposed structure of the final bachelor’s project report. Detailed chapter content, diagrams, references, and appendices will be completed in later stages.