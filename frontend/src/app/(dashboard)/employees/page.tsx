"use client";

import { useCallback, useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { apiFetch } from "@/lib/api";
import { useGlobalError } from "@/components/GlobalErrorProvider";

interface Employee {
  id: number;
  user: number | null;
  first_name: string;
  last_name: string;
  role: string;
  activation_code: string | null;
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

const EMPLOYEE_ROLES = [
  { value: "RECEPTION", label: "Reception" },
  { value: "HOUSEKEEPING", label: "Housekeeping" },
  { value: "MAINTENANCE", label: "Maintenance" },
  { value: "INVENTORY", label: "Inventory" },
  { value: "MANAGER", label: "Manager" },
];

const inputClass =
  "w-full min-w-0 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-gray-50";

const cardClass = "rounded-2xl border border-gray-200 bg-white shadow-sm";

const primaryButtonClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-slate-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButtonClass =
  "inline-flex min-h-10 items-center justify-center rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50";

function getListData<T>(data: T[] | PaginatedResponse<T>): T[] {
  if (Array.isArray(data)) return data;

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
  if (salary === null || salary === "") return "-";

  const amount = Number(salary);

  return Number.isFinite(amount)
    ? amount.toLocaleString(undefined, { maximumFractionDigits: 2 })
    : salary;
}

function getInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);

  return words.length
    ? words
        .slice(0, 2)
        .map((word) => word[0].toUpperCase())
        .join("")
    : "E";
}

function getRoleLabel(role: string) {
  return (
    EMPLOYEE_ROLES.find((item) => item.value === role)?.label || role || "-"
  );
}

export default function EmployeesPage() {
  const { showGlobalError } = useGlobalError();

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [copySuccess, setCopySuccess] = useState(false);

  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showFilters, setShowFilters] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);

  const [showStatusModal, setShowStatusModal] = useState(false);
  const [employeeForStatus, setEmployeeForStatus] = useState<Employee | null>(
    null,
  );

  const [actionLoading, setActionLoading] = useState(false);

  const [activationCode, setActivationCode] = useState("");
  const [activationCodeTitle, setActivationCodeTitle] = useState(
    "Employee Registered",
  );
  const [showActivationCode, setShowActivationCode] = useState(false);

  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    role: "",
    phone: "",
    national_id: "",
    department: "",
    position: "",
    hire_date: "",
    salary: "",
    notes: "",
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      const [employeesData, usersData, currentUserData] = await Promise.all([
        apiFetch("/employees/"),
        apiFetch("/users/"),
        apiFetch("/users/me/"),
      ]);

      setEmployees(
        getListData<Employee>(
          employeesData as Employee[] | PaginatedResponse<Employee>,
        ),
      );

      setUsers(
        getListData<User>(usersData as User[] | PaginatedResponse<User>),
      );
      setCurrentUserId((currentUserData as User).id);
    } catch (err) {
      showGlobalError(getErrorMessage(err, "Failed to load employees."));
    } finally {
      setLoading(false);
    }
  }, [showGlobalError]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function getEmployeeName(employee: Employee) {
    const name =
      `${employee.first_name || ""} ${employee.last_name || ""}`.trim();

    if (name) return name;

    if (employee.user !== null) {
      const user = users.find((item) => item.id === employee.user);

      if (user) {
        const fullName =
          `${user.first_name || ""} ${user.last_name || ""}`.trim();

        return fullName || user.username;
      }
    }

    return `Employee #${employee.id}`;
  }

  function openAddModal() {
    setError("");
    setSuccessMessage("");
    setEditingEmployee(null);

    setForm({
      first_name: "",
      last_name: "",
      role: "",
      phone: "",
      national_id: "",
      department: "",
      position: "",
      hire_date: "",
      salary: "",
      notes: "",
    });

    setShowModal(true);
  }

  function openEditModal(employee: Employee) {
    setError("");
    setSuccessMessage("");
    setEditingEmployee(employee);

    setForm({
      first_name: employee.first_name || "",
      last_name: employee.last_name || "",
      role: employee.role || "RECEPTION",
      phone: employee.phone || "",
      national_id: employee.national_id || "",
      department: employee.department || "",
      position: employee.position || "",
      hire_date: employee.hire_date || "",
      salary: employee.salary || "",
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
    event: ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!form.first_name.trim() || !form.last_name.trim()) {
      setError("Please enter the employee's first and last name.");
      return;
    }

    if (!form.role) {
      setError("Please select a system role.");
      return;
    }
    // Validate phone number: exactly 11 English digits.
    if (!/^[0-9]{11}$/.test(form.phone)) {
      setError("Phone number must contain exactly 11 English digits.");
      return;
    }

    // Validate national ID only if provided: exactly 10 English digits.
    if (form.national_id && !/^[0-9]{10}$/.test(form.national_id)) {
      setError("National ID must contain exactly 10 English digits.");
      return;
    }

    if (!form.position.trim()) {
      setError("Please enter the employee's job position.");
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
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      role: form.role,
      phone: form.phone.trim(),
      national_id: form.national_id.trim(),
      department: form.department.trim(),
      position: form.position.trim(),
      hire_date: form.hire_date || null,
      salary: form.salary || null,
      notes: form.notes.trim(),
    };

    try {
      setActionLoading(true);

      if (editingEmployee) {
        await apiFetch(`/employees/${editingEmployee.id}/`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });

        closeModal();
        await loadData();
        setSuccessMessage("Employee information updated successfully.");
      } else {
        const result = (await apiFetch("/employees/", {
          method: "POST",
          body: JSON.stringify({
            ...payload,
            user: null,
          }),
        })) as Employee;

        closeModal();
        await loadData();

        if (result.activation_code) {
          setActivationCodeTitle("Employee Registered");
          setCopySuccess(false);
          setActivationCode(result.activation_code);
          setShowActivationCode(true);
        } else {
          showGlobalError(
            "Employee was created, but no activation code was returned. Check the backend response.",
          );
        }
      }
    } catch (err) {
      showGlobalError(getErrorMessage(err, "Failed to save employee."));
    } finally {
      setActionLoading(false);
    }
  }

  function openActivationCode(employee: Employee) {
    if (!employee.activation_code || employee.user !== null) {
      showGlobalError("This employee does not have a pending activation code.");
      return;
    }

    setCopySuccess(false);
    setActivationCodeTitle("Activation Code");
    setActivationCode(employee.activation_code);
    setShowActivationCode(true);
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
        getErrorMessage(err, "Failed to update employee status."),
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function copyActivationCode() {
    try {
      await navigator.clipboard.writeText(activationCode);
      setCopySuccess(true);
    } catch {
      setCopySuccess(false);
      showGlobalError(
        "Could not copy the code. Please select and copy it manually.",
      );
    }
  }
  const departments = Array.from(
    new Set(
      employees
        .map((employee) => employee.department?.trim())
        .filter((department): department is string => Boolean(department)),
    ),
  ).sort((a, b) => a.localeCompare(b));

  const searchText = search.trim().toLowerCase();

  const filteredEmployees = employees.filter((employee) => {
    const searchableValues = [
      getEmployeeName(employee),
      employee.first_name || "",
      employee.last_name || "",
      employee.phone || "",
      employee.national_id || "",
      employee.department || "",
      employee.position || "",
      employee.role || "",
    ];

    const matchesSearch = searchableValues.some((value) =>
      value.toLowerCase().includes(searchText),
    );

    const matchesDepartment =
      departmentFilter === "ALL" || employee.department === departmentFilter;

    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "ACTIVE" && employee.is_active) ||
      (statusFilter === "INACTIVE" && !employee.is_active);

    return matchesSearch && matchesDepartment && matchesStatus;
  });

  const activeEmployees = employees.filter(
    (employee) => employee.is_active,
  ).length;

  const inactiveEmployees = employees.length - activeEmployees;
  const departmentCount = departments.length;

  return (
    <div className="min-w-0 space-y-6 sm:space-y-8">
      <header className="flex flex-col gap-4 border-b border-gray-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
            Employees
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-gray-500 sm:text-base">
            Manage hotel employees, roles, departments, and account activation.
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
      {successMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {successMessage}
        </div>
      )}

      <section
        aria-label="Employee summary"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
      >
        <article className={`${cardClass} p-5`}>
          <p className="text-sm font-medium text-gray-500">Total Employees</p>
          <p className="mt-3 text-3xl font-bold text-gray-900">
            {employees.length}
          </p>
          <p className="mt-3 text-sm text-gray-500">All employee records</p>
        </article>

        <article className={`${cardClass} p-5`}>
          <p className="text-sm font-medium text-gray-500">Active Employees</p>
          <p className="mt-3 text-3xl font-bold text-gray-900">
            {activeEmployees}
          </p>
          <p className="mt-3 text-sm text-gray-500">
            Employees marked as active
          </p>
        </article>

        <article className={`${cardClass} p-5 sm:col-span-2 xl:col-span-1`}>
          <p className="text-sm font-medium text-gray-500">Departments</p>
          <p className="mt-3 text-3xl font-bold text-gray-900">
            {departmentCount}
          </p>
          <p className="mt-3 text-sm text-gray-500">
            {inactiveEmployees} inactive employee(s)
          </p>
        </article>
      </section>

      <section className={cardClass}>
        <button
          type="button"
          onClick={() => setShowFilters(!showFilters)}
          aria-expanded={showFilters}
          className="flex w-full items-center justify-between px-5 py-4 text-left"
        >
          <span className="text-sm font-medium text-gray-700">
            🔍 Search &amp; Filter
          </span>
          <span className="text-sm text-gray-400">
            {showFilters ? "⌃" : "⌄"}
          </span>
        </button>

        {showFilters && (
          <div className="border-t border-gray-100 px-5 py-5">
            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <label
                  htmlFor="employee-search"
                  className="mb-1.5 block text-xs font-medium text-gray-600"
                >
                  Search Employee
                </label>
                <input
                  id="employee-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Name, phone, position, role..."
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="department-filter"
                  className="mb-1.5 block text-xs font-medium text-gray-600"
                >
                  Department
                </label>
                <select
                  id="department-filter"
                  value={departmentFilter}
                  onChange={(event) => setDepartmentFilter(event.target.value)}
                  className={inputClass}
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
                  className="mb-1.5 block text-xs font-medium text-gray-600"
                >
                  Status
                </label>
                <select
                  id="status-filter"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className={inputClass}
                >
                  <option value="ALL">All Statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-gray-500">
                Showing {filteredEmployees.length} of {employees.length}{" "}
                employees
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setDepartmentFilter("ALL");
                  setStatusFilter("ALL");
                }}
                className="text-sm font-medium text-gray-600 hover:text-gray-900"
              >
                Clear Filters
              </button>
            </div>
          </div>
        )}
      </section>

      <section className={`${cardClass} min-w-0`}>
        {loading ? (
          <div className="p-10 text-center" role="status">
            <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-4 border-gray-200 border-t-blue-600" />
            <p className="text-sm font-medium text-gray-700">
              Loading employees...
            </p>
          </div>
        ) : filteredEmployees.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <h2 className="text-lg font-semibold text-gray-900">
              No employees found
            </h2>
            <p className="mt-2 text-sm text-gray-500">
              Try changing your search terms or filters.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-2 border-b border-gray-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div>
                <h2 className="text-base font-semibold text-gray-900">
                  All Employees
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Employee details, roles, and account status.
                </p>
              </div>
              <span className="inline-flex self-start rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
                {filteredEmployees.length} employee(s)
              </span>
            </div>

            <div className="min-w-0 overflow-x-auto">
              <table className="w-full min-w-[1150px] text-left">
                <thead className="border-b border-gray-200 bg-gray-50">
                  <tr>
                    {[
                      "Employee",
                      "System Role",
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
                    const employeeName = getEmployeeName(employee);
                    const isCurrentUser = employee.user === currentUserId;
                    console.log("Employee check:", {
                      employeeId: employee.id,
                      employeeUserId: employee.user,
                      currentUserId,
                      isCurrentUser,
                    });

                    return (
                      <tr
                        key={employee.id}
                        className="transition-colors hover:bg-blue-50/40"
                      >
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-sm font-bold text-blue-700">
                              {getInitials(employeeName)}
                            </div>
                            <div>
                              <p className="font-semibold text-gray-900">
                                {employeeName}
                              </p>
                              <p className="mt-1 text-xs text-gray-500">
                                ID: {employee.id} ·{" "}
                                {employee.user !== null
                                  ? "Account linked"
                                  : "Awaiting activation"}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-4 py-4 text-sm text-gray-600">
                          {getRoleLabel(employee.role)}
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
                        </td>

                        <td className="whitespace-nowrap px-4 py-4">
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
                            />
                            {employee.is_active ? "Active" : "Inactive"}
                          </span>
                        </td>

                        <td className="px-4 py-4">
                          <div className="flex flex-wrap gap-2">
                            {!employee.user && employee.activation_code && (
                              <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => openActivationCode(employee)}
                                className="whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                              >
                                View Code
                              </button>
                            )}

                            {!isCurrentUser && (
                              <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => {
                                  setEmployeeForStatus(employee);
                                  setShowStatusModal(true);
                                }}
                                className={`whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-semibold ${
                                  employee.is_active
                                    ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                                    : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                }`}
                              >
                                {employee.is_active ? "Deactivate" : "Rehire"}
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={actionLoading}
                              onClick={() => openEditModal(employee)}
                              className="whitespace-nowrap rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-blue-50"
                            >
                              Edit
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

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
            className="my-auto max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-gray-200 bg-white p-5 shadow-2xl sm:p-7"
          >
            <div className="mb-6 flex items-start justify-between gap-4 border-b border-gray-100 pb-5">
              <div>
                <h2
                  id="employee-modal-title"
                  className="text-xl font-bold text-gray-900"
                >
                  {editingEmployee ? "Edit Employee" : "Add Employee"}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {editingEmployee
                    ? "Update the employee's information."
                    : "Register the employee before they create their own account."}
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={actionLoading}
                aria-label="Close form"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-2xl text-gray-400 hover:bg-gray-100"
              >
                ×
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="employee-first-name"
                    className="mb-2 block text-sm font-semibold text-gray-700"
                  >
                    First Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="employee-first-name"
                    name="first_name"
                    value={form.first_name}
                    onChange={handleChange}
                    required
                    maxLength={150}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    htmlFor="employee-last-name"
                    className="mb-2 block text-sm font-semibold text-gray-700"
                  >
                    Last Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="employee-last-name"
                    name="last_name"
                    value={form.last_name}
                    onChange={handleChange}
                    required
                    maxLength={150}
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="employee-role"
                  className="mb-2 block text-sm font-semibold text-gray-700"
                >
                  System Role <span className="text-red-500">*</span>
                </label>
                <select
                  id="employee-role"
                  name="role"
                  value={form.role}
                  onChange={handleChange}
                  required
                  disabled={Boolean(editingEmployee?.user)}
                  className={inputClass}
                >
                  <option value="">Select System Role</option>

                  {EMPLOYEE_ROLES.map((role) => (
                    <option key={role.value} value={role.value}>
                      {role.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-gray-500">
                  This role determines which parts of the system the employee
                  can access.
                </p>
                {editingEmployee?.user && (
                  <p className="mt-1 text-xs text-amber-700">
                    The role cannot be changed after the employee activates
                    their account.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="employee-phone"
                    className="mb-2 block text-sm font-semibold text-gray-700"
                  >
                    Phone <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="employee-phone"
                    type="tel"
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    required
                    maxLength={11}
                    inputMode="numeric"
                    placeholder="09123456789"
                    className={inputClass}
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    Enter exactly 11 English digits.
                  </p>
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
                    type="text"
                    name="national_id"
                    value={form.national_id}
                    onChange={handleChange}
                    maxLength={10}
                    inputMode="numeric"
                    placeholder="10-digit National ID"
                    className={inputClass}
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    Optional. If entered, exactly 10 English digits.
                  </p>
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
                    placeholder="e.g. Front Desk"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    htmlFor="employee-position"
                    className="mb-2 block text-sm font-semibold text-gray-700"
                  >
                    Job Position <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="employee-position"
                    name="position"
                    value={form.position}
                    onChange={handleChange}
                    required
                    placeholder="e.g. Receptionist"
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
                    step="1"
                    className={inputClass}
                  />
                </div>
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
                      : "Register Employee"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showActivationCode && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-gray-950/60 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="activation-code-title"
            className="my-auto w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-2xl text-emerald-600">
              ✓
            </div>

            <h2
              id="activation-code-title"
              className="mt-4 text-xl font-bold text-gray-900"
            >
              {activationCodeTitle}
            </h2>

            <p className="mt-2 text-sm leading-6 text-gray-600">
              Give this activation code to the employee. They will use it to
              create their own username and password.
            </p>

            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                One-time activation code
              </p>
              <p className="mt-2 break-all font-mono text-sm text-gray-900">
                {activationCode}
              </p>
            </div>

            <p className="mt-3 text-xs leading-5 text-gray-500">
              Store this code securely and share it only with the intended
              employee. It should be used once.
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => void copyActivationCode()}
                className={`${primaryButtonClass} flex-1`}
              >
                Copy Code
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowActivationCode(false);
                  setActivationCode("");
                  setCopySuccess(false);
                }}
                className={`${secondaryButtonClass} flex-1`}
              >
                Close
              </button>
            </div>
            {copySuccess && (
              <p
                role="status"
                className="mt-3 text-center text-sm font-medium text-emerald-700"
              >
                Activation code copied successfully.
              </p>
            )}
          </div>
        </div>
      )}

      {showStatusModal && employeeForStatus && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/50 p-4 backdrop-blur-sm"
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
            className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl"
          >
            <h2
              id="employee-status-title"
              className="text-xl font-bold text-gray-900"
            >
              {employeeForStatus.is_active
                ? "Deactivate Employee"
                : "Rehire Employee"}
            </h2>
            <p className="mt-3 text-sm leading-6 text-gray-600">
              Are you sure you want to{" "}
              {employeeForStatus.is_active ? "deactivate" : "rehire"}{" "}
              <strong>{getEmployeeName(employeeForStatus)}</strong>?
            </p>
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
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
                onClick={() => void toggleEmployeeStatus(employeeForStatus.id)}
                className={`inline-flex min-h-10 items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 ${
                  employeeForStatus.is_active
                    ? "bg-amber-600 hover:bg-amber-700"
                    : "bg-emerald-600 hover:bg-emerald-700"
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
