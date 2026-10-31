# 8. User Guide

## 8.1. Introduction

This document provides the initial structure of the user guide for the Hotel Management System. It is intended to help hotel staff understand how to access the application, navigate the dashboard, use available modules, and perform operations according to their assigned roles.

The system is accessed through a web browser. Each user can access the functions and operations permitted by their assigned role.

## 8.2. System Users

The system defines five main user roles:

| Role | Main Responsibility |
|---|---|
| Manager | Managing and supervising hotel operations |
| Reception | Handling reception, guest, room, and reservation workflows |
| Housekeeping | Performing room cleaning and preparation tasks |
| Maintenance | Handling assigned maintenance tickets and activities |
| Inventory | Managing stock, food inventory, and permitted purchasing workflows |

Hotel guests do not have independent accounts in the staff system. The intended guest workflow uses a room-specific QR Code for submitting service requests and reviews. Practical instructions for this feature will be added after the QR workflow has been fully implemented and verified.

## 8.3. System Requirements for Users

To use the application, users need:

- A computer or device with a web browser.
- Access to the network where the application is running.
- The system URL.
- Valid login credentials.
- An active user account with an assigned role.

Users should keep their login credentials confidential and should not share their accounts with other people.

## 8.4. Logging In

### Login Procedure

1. Open a web browser.
2. Enter the system URL.
3. Open the login page.
4. Enter your username and password.
5. Select the Login button.
6. After successful authentication, the system opens the area available to your role.

### Common Login Problems

| Problem | Recommended Action |
|---|---|
| Incorrect username or password | Check the entered credentials. |
| The application does not open | Check the network connection and server availability. |
| A page is inaccessible | Verify the account role and permissions. |
| The user session has expired | Log in again. |

## 8.5. Understanding the Dashboard

After logging in, users see a dashboard appropriate to their role.

The dashboard provides access to operational information and the modules available to the current user.

Depending on the role, the dashboard may provide:

- Operational summaries and indicators.
- Information related to assigned tasks.
- Navigation to permitted modules through the sidebar.
- Notifications and relevant activity information.
- The logout option.

## 8.6. Role-Based User Instructions

### 8.6.1. Hotel Manager (Manager)

The Manager has access to management functions and supervises hotel operations.

Main areas include:

1. **Dashboard:** View operational information and indicators.
2. **Rooms:** View and manage room information.
3. **Guests:** View and manage guest records.
4. **Reservations:** Create, view, and manage reservations.
5. **Housekeeping:** Supervise housekeeping activities.
6. **Maintenance:** View and manage maintenance activities and tickets.
7. **Assets:** Manage hotel assets.
8. **Inventory:** Manage stock items and quantities.
9. **Food Inventory:** Manage food stock and expiry information.
10. **Purchasing:** Review and manage purchase requests.
11. **Expenses:** Record and review expenses.
12. **Employees:** Manage employee information.
13. **Tasks:** Manage and track tasks.
14. **Reviews:** View and manage reviews.
15. **Notifications:** View system notifications.
16. **Timeline:** View recorded events.

### 8.6.2. Reception

Reception staff handle workflows related to rooms, guests, and reservations.

Main topics covered by this guide:

- Viewing room information.
- Creating and managing guest records.
- Creating and tracking reservations.
- Checking room status.
- Performing permitted guest check-in and check-out workflows.
- Reviewing information required for reception operations.

Available operations must follow the permissions assigned to the Reception role.

### 8.6.3. Housekeeping

Housekeeping staff are responsible for room cleaning and preparation activities.

Main sections available to this role:

- Dashboard
- Rooms
- Guest Requests
- Housekeeping
- Tasks
- Notifications

#### Housekeeping Workflow

1. Log in to the system.
2. View assigned tasks.
3. Review room-related requests.
4. Open the relevant task details.
5. Perform the permitted task operations.
6. Update the task status using the available system functions.

**Access Restrictions:**

- Housekeeping staff can access their assigned tasks and related requests.
- Room information is available for viewing.
- Housekeeping staff cannot manually change room statuses.
- The Reviews section is not included in this role's navigation.

### 8.6.4. Maintenance

Maintenance staff handle assigned maintenance tickets.

#### Maintenance Workflow

1. Log in to the system.
2. View the list of assigned maintenance tickets.
3. Review ticket details.
4. Select Start when the operation is permitted.
5. Perform the required maintenance work.
6. Select Resolve after completing the work.
7. Verify the ticket status.

**Access Restrictions:**

- Maintenance staff can only view their assigned tickets.
- They can perform the permitted Start and Resolve operations.
- They cannot create, edit, delete, or close maintenance tickets.

### 8.6.5. Inventory

Inventory staff manage stock items, food inventory, and purchasing activities within their assigned permissions.

Main topics covered by this guide:

- Viewing and managing inventory items.
- Recording stock changes.
- Reviewing low-stock notifications.
- Managing food inventory records.
- Checking food expiry dates.
- Creating and tracking purchase requests.
- Reviewing purchase request statuses according to assigned permissions.

## 8.7. General Operations

This section explains common operations available in different modules.

### 8.7.1. Viewing and Searching Records

1. Open the required module.
2. View the available records.
3. Use the Search field, if available.
4. Apply available filters to narrow the results.
5. Select a record to view more details.

### 8.7.2. Creating a New Record

1. Open the relevant module.
2. Select the Create or Add option.
3. Enter the required information.
4. Check all mandatory fields.
5. Save the record.
6. Verify the result.

This operation is available only when the current user has the required permission.

### 8.7.3. Editing a Record

1. Find the required record.
2. Select the Edit option.
3. Modify the permitted information.
4. Save the changes.
5. Verify the updated information.

### 8.7.4. Viewing Historical Records

In modules that provide a History section, previous records and completed activities can be reviewed there.

Moving a record to a History view does not necessarily mean that the record has been deleted from the database.

## 8.8. Notifications and Error Handling

### Notifications

Users can view notifications related to their activities and responsibilities.

Examples include:

- Assigned tasks.
- Inventory-related alerts.
- Events related to hotel operations.
- Other notifications generated by the system.

### Error Handling

If an error message appears:

1. Read the message carefully.
2. Review the operation that caused the error.
3. Avoid repeatedly submitting the same unsuccessful operation.
4. If the issue continues, report it to the system administrator.

## 8.9. Logging Out

To log out:

1. Select the Logout option.
2. Confirm the action if a confirmation message appears.
3. Wait until the application redirects you to the login page.
4. Close the browser if necessary.

Users should log out after completing their work, especially when using shared devices.

## 8.10. Security Recommendations

- Do not share your login credentials.
- Use your account only for authorized operations.
- Log out after completing your work.
- Verify information before saving records.
- Do not delete or modify records without permission.
- Report unusual system activity to the system administrator.
- Keep error messages available when reporting technical issues.

## 8.11. Required Screenshots for the Complete User Guide

The following screenshots should be captured from the running application to turn this outline into a complete visual guide:

| ID | Required Screenshot | Description |
|---|---|---|
| IMG-01 | Login Page | Login form |
| IMG-02 | Manager Dashboard | Manager dashboard overview |
| IMG-03 | Reception Dashboard | Reception role interface |
| IMG-04 | Rooms Page | Room list and details |
| IMG-05 | Reservations Page | Reservation list and form |
| IMG-06 | Housekeeping Page | Tasks and related requests |
| IMG-07 | Maintenance Page | Ticket list and permitted actions |
| IMG-08 | Inventory Page | Inventory items and stock |
| IMG-09 | Food Inventory Page | Food stock and expiry information |
| IMG-10 | Purchasing Page | Purchase requests and statuses |
| IMG-11 | Notifications Page | Notification list |
| IMG-12 | Error Modal | Example of a global error message |

Screenshots must be captured from the actual application. Real personal or confidential information must not be exposed in the images.

## 8.12. Remaining Work

The following tasks remain before this document can become the final user guide:

1. Add actual screenshots of the application.
2. Record the exact steps for each operation based on the final user interface.
3. Prepare separate visual instructions for each user role.
4. Complete the guest QR Code instructions after implementation and testing.
5. Review the guide against the final delivered software version.

## 8.13. Conclusion

This document defines the initial structure of the Hotel Management System user guide. It is organized according to the system's user roles so that each user can follow instructions relevant to their responsibilities.

After adding actual screenshots and detailed operational steps, this document can be developed into a complete software user manual.

**Document status:** User guide outline draft

**Version:** 1.0