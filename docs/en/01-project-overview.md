# Project Overview

## 1. Project Title

**Design and Implementation of a Hotel Management System**

## 2. Introduction

The Hotel Management System is a web-based application designed to support and coordinate the day-to-day operations of a hotel. The project consists of a Django and Django REST Framework backend and a Next.js frontend developed with React and TypeScript. The frontend communicates with the backend through API endpoints, while the backend configuration supports PostgreSQL as the database management system.

The application provides role-oriented workspaces to help hotel staff manage operational information and perform tasks relevant to their responsibilities.

## 3. Problem Statement

Hotel operations involve several interconnected activities, including room management, guest records, reservations, housekeeping, maintenance, inventory control, purchasing, employee management, and expense tracking.

When these activities are managed through disconnected tools or manual processes, maintaining consistent records, tracking operational progress, and coordinating between departments can become difficult.

The proposed system aims to centralize these activities in a single web application, improve access to operational information, and provide role-based interfaces for different categories of hotel staff.

## 4. Project Objectives

### 4.1 Primary Objectives

- Centralize essential hotel operational records.
- Provide role-based access and workspaces for hotel employees.
- Manage rooms, guest information, reservations, and room status.
- Record and track housekeeping activities, guest requests, and maintenance work.
- Manage inventory items, stock movements, food inventory, and expiry information.
- Support employee management, task assignment, purchasing, and expense tracking.
- Provide operational dashboards and notifications to help staff monitor relevant activities.

### 4.2 Secondary Objectives

- Improve coordination between hotel departments.
- Make operational records easier to access and maintain.
- Reduce reliance on disconnected record-keeping processes.
- Establish a modular application structure that can be maintained and extended.

## 5. Current System Scope

The project source includes the following functional areas:

1. **User Management and Roles:** user accounts, authentication, and role-based access.
2. **Room Management:** room records and room-status management.
3. **Guest Management:** guest information and related records.
4. **Reservation Management:** reservation records and reservation-related workflows.
5. **Housekeeping:** housekeeping activities and related operational tasks.
6. **Guest Requests:** recording and tracking guest service requests.
7. **Maintenance:** maintenance tickets and repair-related workflows.
8. **Asset Management:** records of hotel assets.
9. **Inventory Management:** inventory items and stock-related operations.
10. **Food Inventory:** food stock and expiry-related information.
11. **Purchasing:** purchase requests and their workflow.
12. **Expense Management:** recording and managing expenses.
13. **Employee Management:** employee records and related administration.
14. **Task Management:** operational task creation and tracking.
15. **Reviews:** guest reviews and related records.
16. **Notifications:** notifications relevant to system activities.
17. **Timeline and Events:** chronological records of relevant events.

The availability of individual actions depends on the implemented functionality and the permissions assigned to each role. The final descriptions of these workflows should be checked against the source code and the results of system testing.

## 6. Scope Exclusions and Limitations

This document describes the current project scope without assuming that unverified capabilities have been implemented.

The following items require separate confirmation before being presented as completed features:

- Online payment processing.
- Integration with external hotel-management or booking platforms.
- Deployment to a production environment.
- Public hosting and production infrastructure.
- Additional features not demonstrated by the submitted source code or test results.

These items should be treated as outside the confirmed scope unless implementation evidence is available.

## 7. Intended Audience and Stakeholders

The intended audience includes:

- **Academic Supervisor and Examiners:** to evaluate the project design, implementation, and results.
- **Hotel Manager:** to oversee hotel operations and access management functions.
- **Reception Staff:** to work with guest records, reservations, and reception-related workflows.
- **Housekeeping Staff:** to handle assigned housekeeping activities.
- **Maintenance Staff:** to manage assigned maintenance work.
- **Inventory Staff:** to handle inventory-related operations.
- **Developers and Maintainers:** to install, configure, test, and extend the application.

The exact actions available to each staff category are determined by the application's implemented role-based permissions.

## 8. Technology Stack

| Component | Technology |
|---|---|
| Backend language | Python |
| Backend framework | Django |
| API framework | Django REST Framework |
| Frontend framework | Next.js |
| UI library | React |
| Frontend language | TypeScript |
| Database | PostgreSQL |
| API communication | HTTP-based API endpoints |

Authentication mechanisms, libraries, and version numbers should be documented in the technical configuration document after being verified against the final project files.

## 9. Documentation Structure

The project documentation is organized into separate documents covering:

- Project overview and scope.
- Functional and non-functional requirements.
- System architecture.
- Modules and role-based permissions.
- API reference.
- Installation and configuration.
- Testing, known issues, and limitations.
- User guide.
- Final academic report.

System diagrams, including the Use Case Diagram, Entity-Relationship Diagram (ERD), architecture diagram, sequence diagrams, and activity diagrams, will be prepared and reviewed separately.

## 10. Glossary

| Term | Definition |
|---|---|
| Frontend | The user interface accessed through a web browser. |
| Backend | The server-side application logic and API implementation. |
| API | An interface through which software components communicate. |
| Role-Based Access Control (RBAC) | An approach to assigning permissions according to user roles. |
| JWT | JSON Web Token, a token format that may be used for authentication. |
| ERD | Entity-Relationship Diagram, representing data entities and their relationships. |
| UML | Unified Modeling Language, used to model system structure and behavior. |
| REST API | An API style that uses HTTP methods and resource-oriented endpoints. |

## 11. Conclusion

The Hotel Management System aims to provide a centralized web application for managing key hotel operations through a modular backend, a browser-based frontend, and role-oriented interfaces. Its current scope covers operational areas such as reservations, housekeeping, maintenance, inventory, purchasing, employees, tasks, and expenses.

The final documentation must remain consistent with the implemented source code, verified behavior, and completed testing.

**Document version:** 1.0  
**Document type:** Project Overview  
**Project:** Hotel Management System