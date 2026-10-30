# 9. Proposed Bachelor’s Project Report Structure

This document presents the proposed structure of the final bachelor’s project report. If the university provides an official template or formatting guidelines, the report structure, chapter order, and presentation requirements must be aligned with them.

## 9.1 Front Matter

- Persian title page
- English title page
- Declaration and approval pages, if required by the university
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

## 9.3 Chapter 2: Theoretical Background and Technologies

1. Introduction to hotel management systems
2. Brief review of comparable solutions and credible sources
3. Django and Django REST Framework
4. Next.js, React, and TypeScript
5. PostgreSQL and object-relational mapping (ORM)
6. REST API architecture and JSON Web Token (JWT)-based authentication
7. Chapter summary

This chapter must be supported by credible, retrievable academic and technical sources. Only technologies and approaches actually used in the project should be described as implemented components.

## 9.4 Chapter 3: Requirements Analysis

1. Identification of stakeholders and user roles
2. Functional requirements
3. Non-functional requirements
4. Business rules
5. Use cases — the diagram will be added in a later stage
6. Textual descriptions of key use cases
7. Chapter summary

Requirements and role descriptions must be consistent with the implemented system and its actual access restrictions.

## 9.5 Chapter 4: System Design

1. Overall system architecture — the diagram will be added in a later stage
2. Module design and relationships between modules
3. Database design and entity–relationship diagram (ERD) — the diagram will be added in a later stage
4. API design
5. Sequence and activity diagrams — to be added in a later stage
6. User interface design and role-based access structure
7. Security considerations and access control
8. Chapter summary

Diagrams must be prepared based on the actual system architecture, database structure, and implemented workflows.

## 9.6 Chapter 5: Implementation

1. Overall project structure
2. Backend implementation
3. Frontend implementation
4. Authentication and authorization
5. Implementation of key modules
6. Selected workflows illustrated with screenshots from the running application
7. Chapter summary

Descriptions in this chapter must reflect the actual source code and verified application behavior. Screenshots should be captured from the running application, with confidential information removed or hidden.

## 9.7 Chapter 6: Testing and Evaluation

1. Test environment and methodology
2. Functional testing of modules
3. Role-based permission testing
4. Testing reservation rules and room-status transitions
5. Testing authentication and error handling
6. Test results, observed defects, and completed fixes
7. Testing limitations and unverified areas
8. Chapter summary

The current documented testing evidence includes:

- Backend automated test suite: 496 tests passed.
- Django system check: no issues identified.
- Frontend production build: successful.

These results must be reported with their actual scope and limitations. They do not, by themselves, prove that every manual workflow, security requirement, or production deployment scenario has been tested successfully.

Tests that have not been executed must not be reported as successful. Any remaining defects or unverified areas should be explicitly documented.

## 9.8 Chapter 7: Conclusion and Future Work

1. Summary of project achievements
2. Evaluation of objective completion based on evidence
3. Limitations of the current version
4. Recommendations for future development

## 9.9 References and Appendices

### References

- Credible and retrievable academic and technical sources
- Official documentation for the technologies used
- A consistent citation style throughout the report

### Appendices

- Installation and configuration guide
- API reference
- Test cases and test results
- Screenshots of important application pages
- Final system diagrams
- Other supporting documentation, as needed

## 9.10 Writing and Documentation Standards

- Every figure and table must have a number, a descriptive caption, and an appropriate reference in the text.
- Avoid claims about functionality, security, or performance that have not been implemented or verified through testing.
- All references must be credible, retrievable, and cited consistently.
- Introduce key English technical terms alongside their Persian equivalents at first use in the Persian report.
- Use consistent formatting for numbers, dates, measurement units, and monetary values throughout the report.
- Use consistent names for technologies, modules, and user roles across all chapters.
- Do not include passwords, secret keys, confidential information, or real personal data in the report or screenshots.
- Prepare the final report after testing is complete, supporting documentation has been reviewed, and the final diagrams have been added.

**Document status:** This is the proposed structure of the final bachelor’s project report. Detailed chapter content, diagrams, references, and appendices will be completed in later stages.