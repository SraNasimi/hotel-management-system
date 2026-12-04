# 8. User Guide

## 8.1. Introduction

This guide explains how to use the Hotel Management System. It introduces the login process, dashboard, main modules, and operations available to users according to their assigned roles.

The system is accessed through a web browser. After logging in, each staff member can access the modules and operations permitted by their assigned role and permissions.

Hotel guests can also use a room-specific QR Code to access the guest interface, submit service requests, track their requests, and provide reviews without having a staff account.

This document provides general usage instructions. Access to specific pages and operations may vary depending on the user's permissions, the current state of a record, and the workflow restrictions of each module.

## 8.2. System Users

The system defines five main staff roles:

| Role         | Main Responsibility                                                |
| ------------ | ------------------------------------------------------------------ |
| Manager      | Managing and supervising hotel operations                          |
| Reception    | Handling reception, guest, room, and reservation workflows         |
| Housekeeping | Performing room cleaning and preparation tasks                     |
| Maintenance  | Handling assigned maintenance tickets and activities               |
| Inventory    | Managing stock, food inventory, and permitted purchasing workflows |

Hotel guests do not have independent accounts in the staff system. They access a guest interface through the QR Code assigned to their room. They can submit service requests, receive a tracking code, check request status, and submit a review when the required conditions are met.

## 8.3. System Requirements for Users

To use the staff application, users need:

- A computer or device with a web browser.
- Access to the network where the application is running.
- The system URL.
- Valid login credentials.
- An active user account with an assigned role.

To use the guest QR workflow, guests need a device capable of scanning QR Codes and network access to open the guest interface.

Users should keep their login credentials confidential and should not share their accounts with other people.

## 8.4. Logging In

### Login Procedure

1. Open a web browser.
2. Enter the system URL.
3. Open the login page.
4. Enter your username and password.
5. Select the Login button.
6. After successful authentication, the system opens the area available to your role.

The user account must be active and have an assigned role. If the account has not yet been activated, the initial activation process must be completed according to the system administrator's instructions.

### Common Login Problems

| Problem                                 | Recommended Action                                                                |
| --------------------------------------- | --------------------------------------------------------------------------------- |
| Incorrect username or password          | Check the entered credentials.                                                    |
| The application does not open           | Check the network connection and server availability.                             |
| A page is inaccessible                  | Verify the account role and permissions.                                          |
| The user session has expired            | Log in again if the application redirects you to the login page.                  |
| Authentication or session renewal fails | Reload the page and report the issue to the system administrator if it continues. |
| The account is inactive                 | Contact the system administrator to check the account status.                     |

## 8.5. Understanding the Dashboard

After logging in, users see a dashboard appropriate to their role.

The dashboard provides an overview of hotel operations, information relevant to the user's responsibilities, and access to permitted system modules.

Depending on the role, the dashboard may display:

- Operational indicators and summaries.
- Information related to the user's tasks and responsibilities.
- Notifications and operational alerts.
- Navigation to permitted modules through the sidebar.
- Information about current requests and activities.

The dashboard content and available functions are not identical for all roles. The visibility of a module does not necessarily mean that every operation within that module is permitted.

## 8.6. Role-Based User Instructions

### 8.6.1. Hotel Manager (Manager)

The Manager has access to management functions and supervises hotel operations.

The main areas available to this role include:

1. **Dashboard:** View operational indicators, summaries, and alerts.
2. **Rooms:** View and manage room information within permitted operations.
3. **Guests:** View and manage guest records.
4. **Reservations:** Create, view, and manage reservations.
5. **Housekeeping:** Supervise housekeeping activities.
6. **Guest Requests:** View and handle guest requests.
7. **Maintenance:** View and manage maintenance activities and tickets.
8. **Assets:** Manage hotel assets.
9. **Inventory:** Manage inventory items, stock quantities, food inventory, and expiry information.
10. **Purchasing:** Review and manage purchase requests.
11. **Expenses:** Record and review expenses.
12. **Employees:** Manage employee information.
13. **Tasks:** Manage and track tasks.
14. **Reviews:** View and manage reviews.
15. **Notifications:** View system notifications.
16. **Timeline:** View recorded events.

The ability to perform individual operations depends on the permissions assigned to the user account and the restrictions of the relevant module.

**Important Notes:**

- Room status and activation status are controlled through the system's defined management fields and business rules. Room status is not provided as a directly editable field in the user interface.
- Changing a record's status may require following the workflow defined for its module.
- The Manager can manage employee account statuses within the available management functions. This is separate from changing room statuses.
- The Timeline section is available to the Manager role for viewing recorded events.

### 8.6.2. Reception

Reception staff handle workflows related to rooms, guests, and reservations.

The main areas covered for this role include:

- Viewing room information and status.
- Creating and managing guest records within permitted operations.
- Creating and tracking reservations.
- Performing permitted guest check-in and check-out operations.
- Reviewing information required for reception workflows.
- Accessing limited task-related workflows when permitted.

**Note about Tasks:**

Reception access to Tasks does not mean unrestricted access to all task-management functions. Some tasks created through review-related workflows require specific follow-up actions, including selecting an Asset and a Maintenance Skill.

**Access Restrictions:**

- Access to each module is determined by the permissions assigned to the Reception role.
- Management sections such as Purchasing are not included in this role's navigation.
- Viewing room information does not grant permission to directly change room status.
- Reservation and reception operations must follow the room-status restrictions and reservation-date rules.

### 8.6.3. Housekeeping

Housekeeping staff are responsible for room cleaning, preparation, and handling room-related requests.

The main sections available to this role include:

- Dashboard
- Rooms
- Guest Requests
- Housekeeping
- Notifications

#### Housekeeping Workflow

1. Log in to your account.
2. Open the Housekeeping section.
3. View assigned tasks and items.
4. Review room-related requests.
5. Open the relevant task or request details.
6. Perform the permitted operations.
7. Update the task status using the available system functions.

**Access Restrictions:**

- Housekeeping staff can access tasks and requests related to their responsibilities.
- Room information is available for viewing.
- Housekeeping staff cannot manually change room statuses.
- Housekeeping tasks are handled within the Housekeeping section; there is no separate Tasks menu for this role.
- The Reviews section is not included in this role's navigation.

### 8.6.4. Maintenance

Maintenance staff handle assigned maintenance tickets.

#### Maintenance Workflow

1. Log in to your account.
2. View the list of assigned maintenance tickets.
3. Review ticket details.
4. Select Start when the operation is permitted.
5. Perform the required maintenance work.
6. Select Resolve after completing the work.
7. Verify the ticket status.

**Access Restrictions:**

- Maintenance staff can access only their assigned tickets.
- They can perform the permitted Start and Resolve operations.
- They cannot create, edit, or delete maintenance tickets.
- Final ticket closure (Close) is reserved for the Manager. Therefore, resolving a ticket by a maintenance employee does not necessarily mean that it has been finally closed.

### 8.6.5. Inventory

Inventory staff manage stock items, food inventory, and purchasing activities within their assigned permissions.

The main areas covered for this role include:

- Viewing and managing inventory items.
- Recording stock changes within permitted operations.
- Reviewing low-stock alerts.
- Managing food inventory records.
- Checking food expiry dates.
- Creating and tracking purchase requests where permitted.
- Reviewing purchase request statuses.

#### Inventory Stock Management

To change stock quantities, users must use the dedicated stock-in or stock-out operations:

- **Stock In:** Records incoming items and increases the available quantity.
- **Stock Out:** Records outgoing items and decreases the available quantity.

Stock quantities should not be changed by directly editing the inventory item's quantity field. This restriction preserves stock movement records and prevents undocumented quantity changes.

#### Food Inventory Management

The Food Inventory section is used to record and review food stock information and expiry dates.

- Information for each batch is maintained in the system.
- Stock quantities must be changed through stock movement operations.
- Deleting a batch may be restricted when stock movement history exists, in order to preserve historical records.
- Before creating or editing a food stock record, users should verify the quantity, unit of measurement, and expiry date.

#### Purchase Request Workflow

Inventory users can create purchase requests and edit requests in permitted states. Approving, rejecting, or completing requests depends on the assigned role and permissions; these operations are not automatically available to the user who created the request.

In the Purchasing section, requests are grouped according to their status:

| Section | Statuses                   |
| ------- | -------------------------- |
| Active  | `PENDING` and `APPROVED`   |
| History | `COMPLETED` and `REJECTED` |

Moving a request to the History view does not mean that it is deleted from the database. Historical records are retained for later reference.

Access to Purchasing is restricted to permitted roles. It is not available to all staff members, including Reception.

## 8.7. General Operations

### 8.7.1. Viewing and Searching Records

1. Open the required module.
2. View the available records.
3. Use the Search field, if available.
4. Apply available filters to narrow the results.
5. Select a record to view more details.

### 8.7.2. Creating a New Record

In modules that support record creation:

1. Open the relevant module.
2. Select the Create or Add option.
3. Enter the required information.
4. Check all mandatory fields.
5. Save the record.
6. Verify the result.

This operation is available only when the user's role and the record's current state permit it. Not all roles can create records in every module.

### 8.7.3. Editing a Record

In sections that support editing:

1. Find the required record.
2. Select the Edit option.
3. Modify the information you are permitted to change.
4. Save the changes.
5. Verify the updated information.

Editing permissions depend on the user's role and the restrictions of the relevant module. Some information, such as stock quantities, can only be changed through dedicated stock-in or stock-out operations.

### 8.7.4. Viewing Historical Records

In modules that provide a History section, previous requests and activities can be reviewed there.

For example, purchase requests with `COMPLETED` or `REJECTED` status appear in the History section.

Moving a record to a History view does not mean that it has been deleted from the database.

### 8.7.5. Understanding Record Statuses

In some modules, the operations available to a user depend on the current status of a record.

For example:

- A purchase request in the Pending state may be editable.
- Approved, rejected, or completed requests are subject to the restrictions defined for their respective states.
- Maintenance tickets can only be updated through the permitted stages of their workflow.
- Stock quantities must be changed through Stock In and Stock Out operations.

Before performing an operation, check the current record status and any instructions or messages displayed by the system.

## 8.8. Guest Access Through the Room QR Code

The system provides a guest workflow based on a QR Code assigned to each room. Guests do not need a staff account to use this feature.

### Guest Features

Through the guest interface, a guest can:

- Access the interface associated with the room.
- Submit service requests or other stay-related requests.
- Receive a tracking code for a submitted request.
- Check request status using the provided tracking information.
- Submit a review when the required conditions are met.

### General Procedure

1. Scan the QR Code assigned to the room using a mobile device or QR scanning application.
2. Open the guest interface associated with that room.
3. Select the required request type.
4. Enter the required information and submit the request.
5. Keep the displayed tracking code for future reference.
6. If needed, use the provided tracking information to check the request status.
7. To submit a review, open the Review section in the guest interface.

### Important Notes

- Each QR Code is associated with a specific room and should not be replaced with the QR Code of another room.
- QR tokens are associated with the room and its token-validation data.
- Deactivating a room invalidates its previously issued QR tokens and prevents access to the guest features associated with that room.
- Inactive rooms cannot be used in public reservation and guest-submission workflows.
- Guests should not enter staff credentials or confidential staff information in the guest interface.
- Review submission is subject to the system's configured restrictions, including stay-related requirements and the restriction of one review per stay.
- Guests should keep their request tracking code until the request process is complete.
- All error scenarios and QR workflow states should be checked and documented through end-to-end testing.

## 8.9. Notifications and Error Handling

### Notifications

Users can view notifications related to their activities and responsibilities.

Examples include:

- Assigned tasks.
- Low-stock alerts.
- Food expiry alerts.
- Events and activities related to hotel operations.
- Other notifications generated by the system.

The notifications available to a user depend on their role and permissions.

### Error Handling

If an error message appears:

1. Read the message carefully.
2. Review the entered information and the operation that caused the error.
3. Avoid repeatedly submitting the same unsuccessful operation.
4. If the issue continues, report the problem and error message to the system administrator.

If an operation appears to have succeeded but no success message or notification is displayed, check the record's current state before attempting the operation again.

## 8.10. Logging Out

To log out:

1. Select the Logout option.
2. Confirm the action if a confirmation message appears.
3. Wait until the application redirects you to the login page.
4. Close the browser if necessary.

During logout, authentication tokens are removed from the browser, and a request is sent to the server to invalidate the refresh token.

After logging out, users must authenticate again before accessing protected areas of the application.

Users should log out after completing their work, especially when using shared devices.

## 8.11. Security Recommendations

- Do not share your login credentials.
- Use your account only for authorized operations.
- Log out after completing your work.
- Verify information before saving records.
- Do not delete or modify records without permission.
- Do not confuse a room's QR Code with the QR Code assigned to another room.
- Keep the guest request tracking code until the request process is complete.
- Report unusual system activity to the system administrator.
- Keep error messages available when reporting technical issues.
- Avoid repeating an operation when the system does not respond; check the record's current state first.

## 8.12. Required Screenshots for the Complete User Guide

The following screenshots should be captured from the running application to turn this document into a complete visual guide:

| ID     | Required Screenshot      | Description                                      |
| ------ | ------------------------ | ------------------------------------------------ |
| IMG-01 | Login Page               | Login form                                       |
| IMG-02 | Manager Dashboard        | Manager dashboard overview                       |
| IMG-03 | Reception Dashboard      | Reception role interface                         |
| IMG-04 | Rooms Page               | Room list and details                            |
| IMG-05 | Reservations Page        | Reservation list and form                        |
| IMG-06 | Housekeeping Page        | Assigned tasks and related requests              |
| IMG-07 | Maintenance Page         | Ticket list and permitted actions                |
| IMG-08 | Inventory Page           | Inventory items and stock information            |
| IMG-09 | Food Inventory Page      | Food stock and expiry information                |
| IMG-10 | Purchasing Page          | Active and History sections                      |
| IMG-11 | Notifications Page       | Notification list                                |
| IMG-12 | Error Modal              | Example of a general error message               |
| IMG-13 | Room QR Code             | Example room-specific QR Code using test data    |
| IMG-14 | Guest Interface          | Service request submission page                  |
| IMG-15 | Request Tracking         | Tracking code and request status                 |
| IMG-16 | Guest Review             | Review submission form in the guest interface    |
| IMG-17 | Stock In and Stock Out   | Example of recording incoming and outgoing stock |
| IMG-18 | Purchase Request Details | Request status and permitted actions             |

Screenshots must be captured from the actual application. Use test data and do not expose real personal or confidential information.

## 8.13. Remaining Work

The following tasks remain before this document can become the final user guide:

1. Add actual screenshots of the application.
2. Record the exact operational steps for each module based on the final user interface.
3. Prepare separate visual instructions for the different user roles.
4. Complete end-to-end testing of the guest QR workflow, particularly active, inactive, and invalid QR scenarios.
5. Complete verification of request submission, tracking-code generation, and request-status tracking.
6. Complete verification of guest review submission and the restrictions related to a stay.
7. Complete the comprehensive manual review of the Active and History sections in Purchasing and organize the existing test evidence.
8. Review page and operation permissions for all roles in the user interface.
9. Capture screenshots and evidence for Stock In and Stock Out operations and the restriction on directly editing stock quantities.
10. Review the guide against the final delivered software version.

**Note:** The presence of a feature in the documentation or its implementation in the code does not, by itself, mean that manual testing has been completed. Final instructions and screenshots must match the actual behavior of the delivered application.

## 8.14. Conclusion

This document describes how to use the Hotel Management System according to its main user roles and implemented features.

In addition to staff workflows, it introduces the guest QR Code workflow, the general process for submitting and tracking guest requests, inventory management, and the purchase request workflow.

After adding actual screenshots, documenting exact operational steps, and completing the remaining manual tests, this document can serve as the complete user manual for the application.

**Document status:** User guide draft; screenshots, detailed interface instructions, and manual test evidence remain outstanding.

**Version:** 1.4

**Last updated:** 2026-12-04
