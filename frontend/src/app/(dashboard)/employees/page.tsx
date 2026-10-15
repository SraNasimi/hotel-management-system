"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useGlobalError } from "@/components/GlobalErrorProvider";

interface Employee {
id: number;
user: number;
phone: string;
national_id: string;
department: string;
position: string;
hire_date: string | null;
salary: string | null;
is_active: boolean;
notes: string;
created_at: string;
}

interface User {
id: number;
username: string;
first_name: string;
last_name: string;
email: string;
}

interface PaginatedResponse<T> {
results: T[];
}

const inputClass =
"w-full min-w-0 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 hover:border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-gray-50";

const cardClass =
"rounded-2xl border border-gray-200 bg-white shadow-sm";

const primaryButtonClass =
"inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-slate-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButtonClass =
"inline-flex min-h-10 items-center justify-center rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50";

function getListData<T>(data: T[] | PaginatedResponse<T>): T[] {
if (Array.isArray(data)) {
return data;
}

if (
data &&
typeof data === "object" &&
"results" in data &&
Array.isArray(data.results)
) {
return data.results;
}

return [];
}

function getErrorMessage(error: unknown, fallback: string): string {
return error instanceof Error && error.message.trim()
? error.message
: fallback;
}

function formatSalary(salary: string | null) {
if (salary === null || salary === "") {
return "-";
}

const amount = Number(salary);

return Number.isFinite(amount)
? amount.toLocaleString(undefined, {
maximumFractionDigits: 2,
})
: salary;
}

function getEmployeeInitials(name: string) {
const words = name.trim().split(/\s+/).filter(Boolean);

if (words.length === 0) {
return "E";
}

return words
.slice(0, 2)
.map((word) => word.charAt(0).toUpperCase())
.join("");
}

export default function EmployeesPage() {
const { showGlobalError } = useGlobalError();

const [employees, setEmployees] = useState<Employee[]>([]);
const [users, setUsers] = useState<User[]>([]);
const [loading, setLoading] = useState(true);
const [error, setError] = useState("");

const [search, setSearch] = useState("");
const [departmentFilter, setDepartmentFilter] = useState("ALL");
const [statusFilter, setStatusFilter] = useState("ALL");

const [showModal, setShowModal] = useState(false);
const [editingEmployee, setEditingEmployee] =
useState<Employee | null>(null);

const [showDeleteModal, setShowDeleteModal] = useState(false);
const [employeeToDelete, setEmployeeToDelete] =
useState<Employee | null>(null);

const [showStatusModal, setShowStatusModal] = useState(false);
const [employeeForStatus, setEmployeeForStatus] =
useState<Employee | null>(null);

const [actionLoading, setActionLoading] = useState(false);

const [form, setForm] = useState({
user: "",
phone: "",
national_id: "",
department: "",
position: "",
hire_date: "",
salary: "",
is_active: true,
notes: "",
});

const loadData = useCallback(async () => {
try {
setLoading(true);

  const [employeesData, usersData] = await Promise.all([
    apiFetch("/employees/"),
    apiFetch("/users/"),
  ]);

  setEmployees(
    getListData<Employee>(
      employeesData as Employee[] | PaginatedResponse<Employee>
    )
  );

  setUsers(
    getListData<User>(
      usersData as User[] | PaginatedResponse<User>
    )
  );
} catch (err) {
  showGlobalError(
    getErrorMessage(err, "Failed to load employees.")
  );
} finally {
  setLoading(false);
}}, [showGlobalError]);

useEffect(() => {
void loadData();
}, [loadData]);

function openAddModal() {
setError("");
setEditingEmployee(null);

setForm({
  user: "",
  phone: "",
  national_id: "",
  department: "",
  position: "",
  hire_date: "",
  salary: "",
  is_active: true,
  notes: "",
});

setShowModal(true);

}

function openEditModal(employee: Employee) {
setError("");
setEditingEmployee(employee);

setForm({
  user: String(employee.user),
  phone: employee.phone || "",
  national_id: employee.national_id || "",
  department: employee.department || "",
  position: employee.position || "",
  hire_date: employee.hire_date || "",
  salary: employee.salary || "",
  is_active: employee.is_active,
  notes: employee.notes || "",
});

setShowModal(true);

}

function closeModal() {
setShowModal(false);
setEditingEmployee(null);
setError("");
}

function handleChange(
event: React.ChangeEvent<
HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
>
) {
const { name, value } = event.target;

setForm((previous) => ({
  ...previous,
  [name]: value,
}));

}

async function handleSubmit(
event: React.FormEvent<HTMLFormElement>
) {
event.preventDefault();

setError("");

if (!editingEmployee && !form.user) {
  setError("Please select a user.");
  return;
}

if (!form.position.trim()) {
  setError("Please enter the employee's position.");
  return;
}

if (form.salary && !Number.isFinite(Number(form.salary))) {
  setError("Please enter a valid salary.");
  return;
}

if (form.salary && Number(form.salary) < 0) {
  setError("Salary cannot be negative.");
  return;
}

const payload = {
  user: Number(form.user),
  phone: form.phone.trim(),
  national_id: form.national_id.trim(),
  department: form.department.trim(),
  position: form.position.trim(),
  hire_date: form.hire_date || null,
  salary: form.salary || null,
  is_active: form.is_active,
  notes: form.notes.trim(),
};

try {
  setActionLoading(true);

  if (editingEmployee) {
    await apiFetch(`/employees/${editingEmployee.id}/`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  } else {
    await apiFetch("/employees/", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  closeModal();
  await loadData();
} catch (err) {
  showGlobalError(
    getErrorMessage(err, "Failed to save employee.")
  );
} finally {
  setActionLoading(false);
}

}

async function toggleEmployeeStatus(id: number) {
try {
setActionLoading(true);

  await apiFetch(`/employees/${id}/toggle_status/`, {
    method: "POST",
  });

  setShowStatusModal(false);
  setEmployeeForStatus(null);

  await loadData();
} catch (err) {
  showGlobalError(
    getErrorMessage(err, "Failed to update employee status.")
  );
} finally {
  setActionLoading(false);
}

}

async function handleDelete(id: number) {
try {
setActionLoading(true);

  await apiFetch(`/employees/${id}/`, {
    method: "DELETE",
  });

  setShowDeleteModal(false);
  setEmployeeToDelete(null);

  await loadData();
} catch (err) {
  showGlobalError(
    getErrorMessage(err, "Failed to delete employee.")
  );
} finally {
  setActionLoading(false);
}

}

function getUserName(userId: number) {
const user = users.find((item) => item.id === userId);

if (!user) {
  return `User #${userId}`;
}

const fullName =
  `${user.first_name || ""} ${user.last_name || ""}`.trim();

return fullName || user.username;

}

const departments = Array.from(
new Set(
employees
.map((employee) => employee.department?.trim())
.filter((department): department is string => Boolean(department))
)
).sort((a, b) => a.localeCompare(b));

const searchText = search.trim().toLowerCase();

const filteredEmployees = employees.filter((employee) => {
const user = users.find((item) => item.id === employee.user);

const searchableValues = [
  getUserName(employee.user),
  user?.username || "",
  user?.email || "",
  employee.phone || "",
  employee.national_id || "",
  employee.department || "",
  employee.position || "",
];

const matchesSearch = searchableValues.some((value) =>
  value.toLowerCase().includes(searchText)
);const matchesDepartment =
  departmentFilter === "ALL" ||
  employee.department === departmentFilter;

const matchesStatus =
  statusFilter === "ALL" ||
  (statusFilter === "ACTIVE" && employee.is_active) ||
  (statusFilter === "INACTIVE" && !employee.is_active);

return matchesSearch && matchesDepartment && matchesStatus;

});

const activeEmployees = employees.filter(
(employee) => employee.is_active
).length;

const inactiveEmployees = employees.length - activeEmployees;

const departmentCount = departments.length;
const [showFilters, setShowFilters] = useState(false);


return (
<div className="min-w-0 space-y-6 sm:space-y-8">
{/* Page Header */}
<header className="flex flex-col gap-4 border-b border-gray-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
<div className="min-w-0">
<h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
Employees
</h1>

      <p className="mt-2 max-w-3xl text-sm leading-6 text-gray-500 sm:text-base">
        Manage hotel employees, departments, and employee information.
      </p>
    </div>

    <button
      type="button"
      onClick={openAddModal}
      className={primaryButtonClass}
    >
      <span className="text-lg" aria-hidden="true">
        +
      </span>
      Add Employee
    </button>
  </header>

  {/* Summary Cards */}
  <section
    aria-label="Employee summary"
    className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
  >
    <article className={`${cardClass} p-5 transition-shadow hover:shadow-md`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-gray-500">
            Total Employees
          </p>

          <p className="mt-3 text-3xl font-bold tracking-tight text-gray-900">
            {employees.length}
          </p>
        </div>

        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-600">
          <span aria-hidden="true">♙</span>
        </div>
      </div>

      <p className="mt-3 text-sm leading-5 text-gray-500">
        All registered employee records
      </p>
    </article>

    <article className={`${cardClass} p-5 transition-shadow hover:shadow-md`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-gray-500">
            Active Employees
          </p>

          <p className="mt-3 text-3xl font-bold tracking-tight text-gray-900">
            {activeEmployees}
          </p>
        </div>

        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-xl text-emerald-600">
          <span aria-hidden="true">✓</span>
        </div>
      </div>

      <p className="mt-3 text-sm leading-5 text-gray-500">
        Employees currently marked as active
      </p>
    </article>

    <article className={`${cardClass} p-5 transition-shadow hover:shadow-md sm:col-span-2 xl:col-span-1`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-gray-500">
            Departments
          </p>

          <p className="mt-3 text-3xl font-bold tracking-tight text-gray-900">
            {departmentCount}
          </p>
        </div>

        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-xl text-violet-600">
          <span aria-hidden="true">▦</span>
        </div>
      </div>

      <p className="mt-3 text-sm leading-5 text-gray-500">
        Departments represented in employee records
      </p>
    </article>
  </section>

  {/* Search and Filters */}
{/* Search & Filter */}
<div className="mb-6 rounded-2xl border border-slate-200 bg-white">
  <button
    type="button"
    onClick={() => setShowFilters(!showFilters)}
    aria-expanded={showFilters}
    aria-controls="employee-filters"
    className="flex w-full items-center justify-between px-5 py-4 text-left"
  >
    <div className="flex items-center gap-2">
      <span className="text-sm font-medium text-slate-700">
        🔍 Search & Filter
      </span>

      {(search.trim() ||
        departmentFilter !== "ALL" ||
        statusFilter !== "ALL") && (
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
          Active
        </span>
      )}
    </div>

    <span className="text-sm text-slate-400">
      {showFilters ? "⌃" : "⌄"}
    </span>
  </button>

  {showFilters && (
    <div
      id="employee-filters"
      className="border-t border-slate-100 px-5 py-5"
    >
      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <label
            htmlFor="employee-search"
            className="mb-1.5 block text-xs font-medium text-slate-600"
          >
            Search Employee
          </label>

          <input
            id="employee-search"
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search employee..."
            className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
          />
        </div>

        <div>
          <label
            htmlFor="department-filter"
            className="mb-1.5 block text-xs font-medium text-slate-600"
          >
            Department
          </label>

          <select
            id="department-filter"
            value={departmentFilter}
            onChange={(event) =>
              setDepartmentFilter(event.target.value)
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
          >
            <option value="ALL">All Departments</option>

            {departments.map((department) => (
              <option key={department} value={department}>
                {department}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="status-filter"
            className="mb-1.5 block text-xs font-medium text-slate-600"
          >
            Status
          </label>

          <select
            id="status-filter"
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value)
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-500">
          Showing{" "}
          <span className="font-medium text-slate-700">
            {filteredEmployees.length}
          </span>{" "}
          of{" "}
          <span className="font-medium text-slate-700">
            {employees.length}
          </span>{" "}
          employees
        </p>

        <div className="flex items-center justify-end gap-4">
          {(search.trim() ||
            departmentFilter !== "ALL" ||
            statusFilter !== "ALL") && (
            <button
              type="button"
              onClick={() => {
                setSearch("");setDepartmentFilter("ALL");
                setStatusFilter("ALL");
              }}
              className="text-sm font-medium text-slate-600 transition hover:text-slate-900"
            >
              Clear Filters
            </button>
          )}

          
        </div>
      </div>
    </div>
  )}
</div>

  {/* Employee Table */}
  <section className="min-w-0">
    {loading ? (
      <div
        className={`${cardClass} p-10 text-center`}
        role="status"
        aria-live="polite"
      >
        <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-4 border-gray-200 border-t-blue-600" />

        <p className="text-sm font-medium text-gray-700">
          Loading employees...
        </p>

        <p className="mt-1 text-sm text-gray-500">
          Please wait while employee records are loaded.
        </p>
      </div>
    ) : filteredEmployees.length === 0 ? (
      <div className={`${cardClass} px-5 py-12 text-center`}>
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gray-100 text-2xl text-gray-500">
          <span aria-hidden="true">⌕</span>
        </div>

        <h2 className="mt-4 text-lg font-semibold text-gray-900">
          No employees found
        </h2>

        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">
          No employees match your current search or filters. Try changing
          your search terms or clearing the filters.
        </p>{(search ||
          departmentFilter !== "ALL" ||
          statusFilter !== "ALL") && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setDepartmentFilter("ALL");
              setStatusFilter("ALL");
            }}
            className={`${primaryButtonClass} mt-5`}
          >
            Clear filters
          </button>
        )}
      </div>
    ) : (
      <div className={`${cardClass} min-w-0`}>
        <div className="flex flex-col gap-2 border-b border-gray-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <h2 className="text-base font-semibold text-gray-900">
              All Employees
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Employee details and account status.
            </p>
          </div>

          <span className="inline-flex self-start rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
            {filteredEmployees.length}{" "}
            {filteredEmployees.length === 1 ? "employee" : "employees"}
          </span>
        </div>

        <div className="min-w-0 overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left">
            <thead className="border-b border-gray-200 bg-gray-50">
              <tr>
                {[
                  "Employee",
                  "Phone",
                  "Department",
                  "Position",
                  "Hire Date",
                  "Salary",
                  "Status",
                  "Actions",
                ].map((heading) => (
                  <th
                    key={heading}
                    scope="col"
                    className="whitespace-nowrap px-4 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {filteredEmployees.map((employee) => {
                const employeeName = getUserName(employee.user);

                return (
                  <tr
                    key={employee.id}
                    className="transition-colors hover:bg-blue-50/40"
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-sm font-bold text-blue-700">
                          {getEmployeeInitials(employeeName)}
                        </div>

                        <div className="min-w-0">
                          <p className="font-semibold text-gray-900">
                            {employeeName}
                          </p>

                          <p className="mt-1 text-xs text-gray-500">
                            ID: {employee.id}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 text-sm text-gray-600">
                      {employee.phone || "-"}
                    </td>

                    <td className="px-4 py-4 text-sm text-gray-600">
                      {employee.department || "-"}
                    </td>

                    <td className="px-4 py-4 text-sm text-gray-600">
                      {employee.position || "-"}
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 text-sm text-gray-600">
                      {employee.hire_date || "-"}
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 text-sm font-medium text-gray-800">
                      {formatSalary(employee.salary)}
                    </td><td className="whitespace-nowrap px-4 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
                          employee.is_active
                            ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
                            : "bg-red-50 text-red-700 ring-1 ring-inset ring-red-200"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            employee.is_active
                              ? "bg-emerald-500"
                              : "bg-red-500"
                          }`}
                          aria-hidden="true"
                        />

                        {employee.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => {
                            setEmployeeForStatus(employee);
                            setShowStatusModal(true);
                          }}
                          className={`whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                            employee.is_active
                              ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          }`}
                        >
                          {employee.is_active ? "Deactivate" : "Rehire"}
                        </button>

                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => openEditModal(employee)}
                          className="whitespace-nowrap rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => {
                            setEmployeeToDelete(employee);
                            setShowDeleteModal(true);
                          }}
                          className="whitespace-nowrap rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    )}
  </section>

  {/* Add / Edit Employee Modal */}
  {showModal && (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-gray-950/50 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !actionLoading) {
          closeModal();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="employee-modal-title"
        className="my-auto max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-gray-200 bg-white p-5 shadow-2xl sm:p-7">
        <div className="mb-6 flex items-start justify-between gap-4 border-b border-gray-100 pb-5">
          <div>
            <h2
              id="employee-modal-title"
              className="text-xl font-bold tracking-tight text-gray-900"
            >
              {editingEmployee ? "Edit Employee" : "Add Employee"}
            </h2>

            <p className="mt-1 text-sm leading-6 text-gray-500">
              {editingEmployee
                ? "Update the employee's information."
                : "Enter the details for the new employee."}
            </p>
          </div>

          <button
            type="button"
            onClick={closeModal}
            disabled={actionLoading}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-2xl text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
            aria-label="Close form"
          >
            ×
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="employee-user"
              className="mb-2 block text-sm font-semibold text-gray-700"
            >
              User <span className="text-red-500">*</span>
            </label>

            <select
              id="employee-user"
              name="user"
              value={form.user}
              onChange={handleChange}
              required
              disabled={!!editingEmployee}
              className={inputClass}
            >
              <option value="">Select a user</option>

              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {getUserName(user.id)} - {user.username}
                </option>
              ))}
            </select>

            {editingEmployee && (
              <p className="mt-2 text-xs leading-5 text-gray-500">
                The user account cannot be changed while editing an
                employee.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="employee-phone"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Phone
              </label>

              <input
                id="employee-phone"
                name="phone"
                value={form.phone}
                onChange={handleChange}
                required
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="employee-national-id"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                National ID
              </label>

              <input
                id="employee-national-id"
                name="national_id"
                value={form.national_id}
                onChange={handleChange}
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="employee-department"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Department
              </label>

              <input
                id="employee-department"
                name="department"
                value={form.department}
                onChange={handleChange}
                placeholder="e.g. Reception"
                className={inputClass}
              />
            </div><div>
              <label
                htmlFor="employee-position"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Position <span className="text-red-500">*</span>
              </label>

              <input
                id="employee-position"
                name="position"
                value={form.position}
                onChange={handleChange}
                required
                placeholder="e.g. Reception Manager"
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="employee-hire-date"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Hire Date
              </label>

              <input
                id="employee-hire-date"
                type="date"
                name="hire_date"
                value={form.hire_date}
                onChange={handleChange}
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="employee-salary"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Salary
              </label>

              <input
                id="employee-salary"
                type="number"
                name="salary"
                value={form.salary}
                onChange={handleChange}
                min="0"
                step="0.01"
                className={inputClass}
              />
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
            <label className="flex cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(event) =>
                  setForm((previous) => ({
                    ...previous,
                    is_active: event.target.checked,
                  }))
                }
                className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />

              <span>
                <span className="block text-sm font-semibold text-gray-800">
                  Active Employee
                </span>

                <span className="mt-1 block text-xs leading-5 text-gray-500">
                  Mark this employee as currently active.
                </span>
              </span>
            </label>
          </div>

          <div>
            <label
              htmlFor="employee-notes"
              className="mb-2 block text-sm font-semibold text-gray-700"
            >
              Notes
            </label>

            <textarea
              id="employee-notes"
              name="notes"
              value={form.notes}
              onChange={handleChange}
              rows={3}
              placeholder="Additional information..."
              className={inputClass}
            />
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={closeModal}
              disabled={actionLoading}
              className={secondaryButtonClass}
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={actionLoading}
              className={primaryButtonClass}
            >
              {actionLoading
                ? "Saving..."
                : editingEmployee
                  ? "Save Changes"
                  : "Add Employee"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )}{/* Delete Confirmation Modal */}
  {showDeleteModal && employeeToDelete && (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-gray-950/50 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !actionLoading) {
          setShowDeleteModal(false);
          setEmployeeToDelete(null);
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-employee-title"
        className="my-auto w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-xl text-red-600">
          <span aria-hidden="true">!</span>
        </div>

        <h2
          id="delete-employee-title"
          className="mt-4 text-xl font-bold text-gray-900"
        >
          Delete Employee
        </h2>

        <p className="mt-3 text-sm leading-6 text-gray-600">
          Are you sure you want to delete{" "}
          <span className="font-semibold text-gray-900">
            {getUserName(employeeToDelete.user)}
          </span>
          ? This action cannot be undone.
        </p>

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={actionLoading}
            onClick={() => {
              setShowDeleteModal(false);
              setEmployeeToDelete(null);
            }}
            className={secondaryButtonClass}
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={actionLoading}
            onClick={() => void handleDelete(employeeToDelete.id)}
            className="inline-flex min-h-10 items-center justify-center rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {actionLoading ? "Deleting..." : "Delete Employee"}
          </button>
        </div>
      </div>
    </div>
  )}

  {/* Employee Status Confirmation Modal */}
  {showStatusModal && employeeForStatus && (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-gray-950/50 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !actionLoading) {
          setShowStatusModal(false);
          setEmployeeForStatus(null);
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="employee-status-title"
        className="my-auto w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl"
      >
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-xl text-xl ${
            employeeForStatus.is_active
              ? "bg-amber-50 text-amber-600"
              : "bg-emerald-50 text-emerald-600"
          }`}
        >
          <span aria-hidden="true">
            {employeeForStatus.is_active ? "!" : "✓"}
          </span>
        </div>

        <h2
          id="employee-status-title"
          className="mt-4 text-xl font-bold text-gray-900"
        >
          {employeeForStatus.is_active
            ? "Deactivate Employee"
            : "Rehire Employee"}
        </h2>

        <p className="mt-3 text-sm leading-6 text-gray-600">
          Are you sure you want to{" "}
          <span className="font-semibold text-gray-900">
            {employeeForStatus.is_active ? "deactivate" : "rehire"}
          </span>{" "}
          <span className="font-semibold text-gray-900">
            {getUserName(employeeForStatus.user)}
          </span>
          ?
          {employeeForStatus.is_active && (
            <> This employee will no longer be considered active.</>
          )}
        </p><div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={actionLoading}
            onClick={() => {
              setShowStatusModal(false);
              setEmployeeForStatus(null);
            }}
            className={secondaryButtonClass}
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={actionLoading}
            onClick={() =>
              void toggleEmployeeStatus(employeeForStatus.id)
            }
            className={`inline-flex min-h-10 items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
              employeeForStatus.is_active
                ? "bg-amber-600 hover:bg-amber-700 focus-visible:ring-amber-500"
                : "bg-emerald-600 hover:bg-emerald-700 focus-visible:ring-emerald-500"
            }`}
          >
            {actionLoading
              ? "Please wait..."
              : employeeForStatus.is_active
                ? "Deactivate"
                : "Rehire"}
          </button>
        </div>
      </div>
    </div>
  )}
</div>

);
}