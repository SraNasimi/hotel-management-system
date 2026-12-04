# 1. Project Overview

## 1.1 Project Title

**English:** Design and Implementation of a Hotel Management System

**Persian:** طراحی و پیاده‌سازی سیستم مدیریت هتل

## 1.2 Project Introduction

The Hotel Management System is a web-based application designed to support and integrate various managerial and operational processes within a hotel. It brings together several hotel management areas, including room management, guest management, reservations, housekeeping, maintenance, asset management, inventory, purchasing, employee management, and expense management within a unified software environment.

The software architecture consists of two main components:

- **Backend:** Developed using Python, Django, and Django REST Framework. It is responsible for application logic, request processing, data validation, access control, and providing Application Programming Interfaces (APIs).
- **Frontend:** Developed using Next.js, React, and TypeScript. It provides the web-based user interface through which hotel staff interact with the system.

The frontend communicates with the backend through APIs, while application data is stored in a PostgreSQL database.

The system supports two interface languages, Persian and English. The interface layout adjusts to the selected language, including right-to-left (RTL) and left-to-right (LTR) text direction. Date and number presentation is also adapted to the selected language through the application's localization mechanisms.

The system supports five main staff roles: Manager, Reception, Housekeeping, Maintenance, and Inventory. User access to different sections and operations is controlled according to the assigned role and the permissions defined in the application.

Staff authentication is implemented using a JSON Web Token (JWT)-based mechanism.

Hotel guests can use a room-specific QR Code workflow without creating user accounts. By scanning the QR Code assigned to their room, guests can submit service requests and receive tracking codes. These codes are stored in the browser and can be used to view and track request statuses. Guests can also submit a review with a rating from 1 to 5 during an active stay. Only one review can be submitted for each active stay.

## 1.3 Problem Statement

The daily operation of a hotel requires coordination among several departments, including reception, room management, housekeeping, maintenance, inventory, purchasing, and financial administration. When information is distributed across separate tools or manual processes, accessing up-to-date information, tracking requests, coordinating employees, and monitoring operational activities can become difficult.

Therefore, an integrated system for recording, organizing, and tracking information and activities across different hotel departments can be valuable. Such a system can structure access to information, improve coordination among employees, and support better monitoring of operational processes.

This project addresses these needs by providing a web-based system that supports a range of essential hotel management processes. The extent to which these objectives are achieved should be evaluated based on the implemented features and the results of system testing.

## 1.4 Project Objectives

### 1.4.1 Main Objective

To design and implement an integrated web-based system that supports hotel management and operational processes while providing role-based access control for different categories of staff.

### 1.4.2 Specific Objectives

The specific objectives of the project are:

1. To centralize information related to rooms, guests, and reservations.
2. To provide functionality for managing and tracking housekeeping activities.
3. To support the recording and tracking of maintenance issues and requests.
4. To manage hotel assets and inventory items.
5. To support food inventory management and the monitoring of expiration dates.
6. To provide facilities for employee and task management.
7. To support the recording and tracking of purchasing requests and expenses.
8. To provide functionality for managing guest reviews and system notifications.
9. To present dashboards and summarized information to support operational monitoring.
10. To control user access according to predefined roles and responsibilities.
11. To establish a maintainable and extensible software structure for future development.
12. To allow hotel guests to submit service requests, track their statuses, and submit reviews through room-specific QR Codes.
13. To provide a bilingual user interface in Persian and English, with appropriate layout direction and localized date and number presentation.
14. To provide a room availability calendar to support the monitoring of room-related schedules.
15. To support preventive maintenance scheduling and the management of scheduled room maintenance periods.
16. To apply validation rules to important guest and employee information, including phone numbers and national identification numbers.

## 1.5 Project Scope

The project scope is defined based on the backend implementation and the pages and components identified in the reviewed frontend version. The main functional areas include:

- **Users and Roles:** User information management, authentication, and access control.
- **Room Management:** Viewing and managing room information, as well as activating or deactivating rooms within the permissions defined by the system. Operational room statuses are updated according to the system's business logic and cannot be manually changed through routine room management operations.
- **Room Availability Calendar:** Displaying room-related availability information and relevant scheduled periods to support room planning and monitoring.
- **Guest Management:** Recording and managing hotel guest information.
- **Reservation Management:** Creating and tracking reservations and managing guest check-in and check-out processes. The check-in date must match the arrival date recorded in the reservation; check-in is not permitted before or after that date.
- **Housekeeping:** Managing room cleaning and preparation activities.
- **Guest Requests:** Recording and tracking guest service requests through room-specific QR Codes without requiring user accounts.
- **Maintenance Management:** Recording and tracking technical issues and maintenance requests.
- **Preventive Maintenance:** Scheduling and managing planned room maintenance periods.
- **Asset Management:** Recording and managing hotel asset information.
- **Inventory Management:** Managing inventory items and stock information.
- **Food Inventory:** Managing food-related inventory information and expiration dates.
- **Purchasing:** Recording and tracking purchasing requests and their statuses.
- **Expense Management:** Recording and managing hotel expenses.
- **Employee Management:** Managing employee information.
- **Task Management:** Creating, assigning, and tracking tasks within the permissions defined for each role.
- **Reviews:** Supporting guest review submission and viewing through the available backend functionality and related frontend sections.
- **Notifications:** Displaying and tracking notifications generated by system activities.
- **Timeline:** Recording and displaying events related to system operations.
- **Localization:** Supporting Persian and English interfaces, including RTL/LTR layout direction and localized date and number presentation.

The system applies validation rules to selected personal information fields. Phone numbers must contain exactly 11 digits. National identification numbers are optional; however, when provided, they must contain exactly 10 digits.

Access to each module and its operations depends on the user's role and the permissions defined in the application. The presence of a page in the frontend does not imply that all user roles have equal access to every operation. Access restrictions are also enforced by the backend.

Furthermore, the existence of a module in the source code does not, by itself, establish that every related feature is fully implemented and verified. The implementation status of each feature should be determined by examining its functionality, access permissions, and test results.

## 1.6 Project Limitations and Features Outside the Confirmed Scope

This documentation describes the features identified in the reviewed version of the project. The following items should not be considered completed system features unless they are separately implemented and verified:

- Online payment processing and integration with banking payment gateways.
- Integration with external reservation or hotel management platforms.
- Independent guest accounts and a dedicated guest dashboard.
- Production deployment on a public server.
- Guaranteed scalability, availability, or security in a production environment.
- Features that are only planned for future development.

The actual operation of the system also depends on the runtime environment, database configuration, user permissions, and system testing results.

The guest QR Code workflow, including service request submission, tracking-code retrieval, request-status viewing, and review submission, has been implemented. Part of this workflow has also been manually tested, including opening a room page through a QR Code, submitting a guest request, updating its status, and submitting a review. However, comprehensive end-to-end testing of QR Code scenarios, including valid and invalid codes, active and inactive rooms, and the complete request submission and tracking process, together with the recording of final evidence, remains outstanding.

The room availability calendar and preventive maintenance functionality have been included in the project. Their complete behavior and related workflows should be evaluated through the relevant testing scenarios. Their inclusion in the project documentation should not be interpreted as confirmation that all scenarios have passed manual testing.

## 1.7 Project Users and Stakeholders

The main stakeholders of the project include the following groups:

1. **Hotel Manager:** Responsible for supervising and managing hotel operations within the permissions defined by the system.
2. **Reception Staff:** Responsible for reception-related activities and other processes assigned to this role.
3. **Housekeeping Staff:** Responsible for room cleaning and preparation activities.
4. **Maintenance Staff:** Responsible for handling authorized maintenance requests and tasks.
5. **Inventory Staff:** Responsible for inventory-related activities and purchasing processes within the permissions assigned to this role.
6. **Hotel Guests:** Users of the hotel's services who can submit service requests through their room-specific QR Codes without having user accounts. They receive tracking codes to follow their requests and can submit one review during an active stay.
7. **Project Supervisor and Academic Evaluators:** Responsible for evaluating the project's analysis, design, implementation, and documentation.
8. **System Developers and Maintainers:** Responsible for installation, maintenance, troubleshooting, and further development of the software.

The five staff roles are defined in the backend user model. Detailed permissions and permitted operations for each role are explained in the section dedicated to modules and user roles.

## 1.8 Technologies Used

The main technologies identified in the project are:

| Component              | Technology                                              | Purpose                                                                   |
| ---------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------- |
| Backend Language       | Python                                                  | Developing server-side application logic                                  |
| Backend Framework      | Django                                                  | Implementing application logic and data management                        |
| API Framework          | Django REST Framework                                   | Providing APIs for communication between application components           |
| Frontend Framework     | Next.js                                                 | Structuring the web application and handling routing                      |
| UI Library             | React                                                   | Building user interface components                                        |
| Frontend Language      | TypeScript                                              | Defining data types and supporting structured frontend development        |
| Database               | PostgreSQL                                              | Storing application data                                                  |
| Authentication         | Simple JWT                                              | Implementing JWT-based authentication                                     |
| Interface Localization | LanguageProvider and application localization utilities | Managing interface language, layout direction, and localized presentation |

Exact dependency versions and runtime configuration details are provided in the Installation and Configuration documentation.

## 1.9 Documentation Structure

The project documentation is organized to cover the analysis, design, implementation, and evaluation stages of the system. Its main sections include:

- Project overview and objectives.
- Functional and non-functional requirements.
- System architecture and design.
- Modules and user roles.
- API reference.
- Installation and configuration guide.
- Testing results and identified limitations.
- System user guide.
- Final academic report structure and future development recommendations.

UML diagrams, including Use Case, Entity-Relationship (ERD), Sequence, and Activity diagrams, as well as other required diagrams, should be prepared based on the actual system structure and implemented workflows and then included in the relevant documentation sections.

## 1.10 Glossary

| Term                       | Definition                                                                                                |
| -------------------------- | --------------------------------------------------------------------------------------------------------- |
| Frontend                   | The user interface through which users interact with the application in a web browser.                    |
| Backend                    | The server-side application logic and API implementation.                                                 |
| API                        | An interface that allows software components to communicate with each other.                              |
| RBAC                       | Role-Based Access Control; an approach to assigning permissions according to user roles.                  |
| JWT                        | JSON Web Token; a token format used in the project's authentication mechanism.                            |
| Simple JWT                 | A package used to implement JWT-based authentication in Django REST Framework.                            |
| ERD                        | Entity-Relationship Diagram; a diagram representing data entities and their relationships.                |
| UML                        | Unified Modeling Language; a modeling language used to describe software structure and behavior.          |
| REST API                   | An API design style that uses HTTP methods and resources for communication between software components.   |
| QR Code                    | A machine-readable code that allows guests to access the service-request page associated with their room. |
| Check-in                   | The process of registering a guest's arrival at the hotel.                                                |
| Check-out                  | The process of registering a guest's departure from the hotel.                                            |
| Room Availability Calendar | A calendar interface for viewing room availability and relevant scheduled periods.                        |
| Preventive Maintenance     | Planned maintenance activities intended to help maintain rooms and equipment.                             |
| RTL                        | Right-to-Left; a text and layout direction used by languages such as Persian.                             |
| LTR                        | Left-to-Right; a text and layout direction used by languages such as English.                             |
| Localization               | Adapting an application's interface and presentation to a selected language and its conventions.          |

## 1.11 Summary

This chapter introduced the problem statement, objectives, scope, stakeholders, and technologies of the Hotel Management System.

The project aims to provide an integrated platform that supports several managerial and operational processes within a hotel. It also includes a bilingual interface, room availability monitoring, and preventive maintenance functionality alongside its core management modules.

The following chapters examine the system requirements, software architecture, data structure, modules, user roles, communication between software components, and testing results in greater detail.

---

**Document Status:** Bachelor Project Documentation — Draft

**Version:** 1.3

**Last Updated:** 2026-12-04

**Note:** Before final submission, this chapter should be reviewed against the final source code, completed system testing results, and the academic institution's documentation requirements.
