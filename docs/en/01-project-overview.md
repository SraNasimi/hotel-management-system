# 1. Project Overview

## 1.1 Project Title

**Persian:** طراحی و پیاده‌سازی سیستم مدیریت هتل

**English:** Design and Implementation of a Hotel Management System

## 1.2 Introduction

The Hotel Management System is a web-based application designed to support and coordinate the managerial and operational processes of a hotel. It brings together several hotel departments and activities, including room management, guest records, reservations, housekeeping, maintenance, inventory, employee management, and expense tracking.

The software architecture consists of two main components: a backend and a frontend. The backend is developed using Django and Django REST Framework and is responsible for application logic, request processing, and API services. The frontend is implemented using Next.js, React, and TypeScript and provides the user interface for hotel staff. Communication between these components takes place through API endpoints. PostgreSQL is used as the project's database management system.

The application supports different user roles so that access can be managed according to employees' responsibilities. User authentication is implemented using JSON Web Token (JWT)-based authentication through Simple JWT. Access permissions are enforced through the backend and reflected in the user interface. Further details about roles and their permissions are provided in the requirements analysis and system design sections.

Hotel guests do not have independent user accounts or a dedicated guest panel. The planned guest-service workflow uses a QR Code assigned to each room, through which guests can submit service requests and room reviews. The implementation and final testing status of this workflow must be considered separately from the staff-facing modules.

## 1.3 Problem Statement

Hotel operations involve several interconnected activities, including room management, guest records, reservations, housekeeping, maintenance, inventory control, purchasing, employee management, and expense tracking.

When these activities are managed through disconnected tools or manual processes, maintaining consistent records, tracking operational progress, and coordinating between departments can become difficult.

An integrated system can provide a structured way to record, organize, and track information and activities across different hotel departments. Such a system can improve access to operational information, support coordination between employees, and help management monitor hotel activities.

This project addresses these needs by providing a web-based application for managing a range of essential hotel operations. The extent to which these objectives have been achieved must be evaluated based on implemented functionality and system testing results.

## 1.4 Project Objectives

### 1.4.1 Primary Objective

To design and implement an integrated web-based system that supports hotel managerial and operational processes while managing user access according to predefined roles.

### 1.4.2 Secondary Objectives

The secondary objectives include:

1. Centralizing information related to rooms, guests, and reservations.
2. Supporting the management and tracking of housekeeping activities.
3. Providing functionality for recording and tracking maintenance requests and activities.
4. Managing hotel asset information and inventory items.
5. Supporting food inventory records and expiry-date information.
6. Providing employee management and task-related functionality.
7. Supporting the recording and tracking of purchase requests and expenses.
8. Providing functionality for recording and viewing reviews and system notifications.
9. Providing dashboards and summary information to help monitor hotel operations.
10. Managing user access according to predefined roles and responsibilities.
11. Establishing a maintainable and extensible structure for future development.

## 1.5 Current System Scope

The current project scope is defined according to the modules identified in the reviewed source code. These functional areas include:

1. **User Management and Roles:** user information, authentication, and access control.
2. **Room Management:** room information and room-status management.
3. **Guest Management:** information related to hotel guests.
4. **Reservation Management:** reservation records and related workflows.
5. **Housekeeping:** activities and processes related to room cleaning and preparation.
6. **Guest Requests:** recording and tracking guest service requests.
7. **Maintenance:** maintenance records, repair requests, and related workflows.
8. **Asset Management:** information about hotel assets.
9. **Inventory Management:** inventory items and stock records.
10. **Food Inventory:** food stock information and expiry dates.
11. **Purchasing:** purchase requests and their statuses.
12. **Expense Management:** recording and managing expense information.
13. **Employee Management:** employee records and related administrative processes.
14. **Task Management:** creating and tracking operational tasks.
15. **Reviews:** records of reviews submitted through the system.
16. **Notifications:** notifications related to system activities.
17. **Timeline and Events:** recording or displaying relevant events chronologically, according to the existing implementation.

Access to individual module actions depends on the implemented functionality and permissions assigned to each role. For example, housekeeping and maintenance employees are restricted to operations related to their assigned responsibilities.

The presence of a module in the source code does not, by itself, confirm that every related function is complete or fully verified. The final description of each capability must be based on implementation details, access permissions, and test results.

## 1.6 Scope Exclusions and Limitations

This document describes the identifiable capabilities of the reviewed project version. The following items are not considered confirmed features unless separate implementation and testing evidence is available:

- Online payment processing and integration with banking gateways.
- Integration with external hotel-management or booking platforms.
- Deployment to a public production server.
- Guarantees of scalability, availability, or security in a production environment.
- Features that exist only in the future development plan.

The actual behavior of the system also depends on its runtime configuration, database settings, user permissions, and final testing results.

## 1.7 Intended Users and Stakeholders

The main stakeholders of the project include:

1. **Hotel Manager (Manager):** responsible for supervising and managing hotel operations within the permissions assigned to this role.
2. **Reception Staff (Reception):** responsible for reception-related activities and workflows assigned to this role.
3. **Housekeeping Staff (Housekeeping):** responsible for room cleaning and preparation activities.
4. **Maintenance Staff (Maintenance):** responsible for handling authorized maintenance requests and tasks.
5. **Inventory Staff (Inventory):** responsible for inventory-related activities and purchasing workflows within the assigned permissions.
6. **Hotel Guests (Guests):** intended users of room-related services. The planned room-specific QR Code workflow is designed to allow guests to submit service requests and reviews without requiring independent user accounts.
7. **Academic Supervisor and Examiners:** responsible for evaluating the project's analysis, design, implementation, and documentation.
8. **Developers and System Maintainers:** responsible for installing, maintaining, troubleshooting, and extending the application.

The exact roles and permitted operations must be consistent with the user model, backend permissions, and frontend access logic.

## 1.8 Technology Stack

The main technologies identified in the project are:

| Component | Technology | Purpose |
|---|---|---|
| Backend language | Python | Server-side development |
| Backend framework | Django | Application logic and backend services |
| API framework | Django REST Framework | Providing APIs for communication between system components |
| Frontend framework | Next.js | Web application structure and routing |
| UI library | React | Building user interface components |
| Frontend language | TypeScript | Type definitions and safer frontend development |
| Database | PostgreSQL | Storing application data |
| Authentication | Simple JWT | JWT-based authentication |

The exact dependency versions and environment configuration details are documented separately in the installation and technical documentation.

## 1.9 Project Documentation Structure

The project documentation is organized to cover the analysis, design, implementation, and evaluation of the system. Its main sections include:

- Project overview and objectives.
- Functional and non-functional requirements.
- System architecture and design.
- Database structure and design information.
- API documentation.
- Module descriptions and user roles.
- Installation and configuration guide.
- Testing results and identified limitations.
- User guide.
- Final academic report and future development recommendations.

UML diagrams, including the Use Case Diagram, Entity-Relationship Diagram (ERD), Sequence Diagrams, Activity Diagrams, and other required diagrams, will be added to their relevant sections at a later stage.

## 1.10 Glossary

| Term | Definition |
|---|---|
| Frontend | The user interface accessed through a web browser. |
| Backend | The server-side application logic and API implementation. |
| API | An interface through which software components communicate. |
| Role-Based Access Control (RBAC) | An approach to assigning permissions according to user roles. |
| JWT | JSON Web Token, a token format used in the project's authentication mechanism. |
| Simple JWT | A Django REST Framework package for JWT-based authentication. |
| ERD | Entity-Relationship Diagram, representing data entities and their relationships. |
| UML | Unified Modeling Language, used to model system structure and behavior. |
| REST API | An API style that uses HTTP methods and resource-oriented endpoints. |

## 1.11 Conclusion

This chapter introduced the problem, objectives, scope, stakeholders, and technologies of the Hotel Management System. The project aims to provide an integrated platform for managing a range of hotel operational processes.

The following chapters examine the system requirements, architecture, database model, software components, interactions between system modules, and testing results in greater detail.

---

**Document status:** Project documentation draft

**Version:** 1.0

**Note:** Before final submission, this chapter must be reviewed against the final source code, verified test results, and the university's approved formatting requirements.