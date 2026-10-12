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
  "w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500";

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

function getErrorMessage(
  error: unknown,
  fallback: string
): string {
  return error instanceof Error && error.message.trim()
    ? error.message
    : fallback;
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
    }
  }, [showGlobalError]);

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
  }function handleChange(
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

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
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

    if (form.salary && Number(form.salary) < 0) {
      setError("Salary cannot be negative.");
      return;
    }

    if (form.salary && !Number.isFinite(Number(form.salary))) {
      setError("Please enter a valid salary.");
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
    );

    const matchesDepartment =
      departmentFilter === "ALL" ||
      employee.department === departmentFilter;

    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "ACTIVE" && employee.is_active) ||
      (statusFilter === "INACTIVE" && !employee.is_active);

    return matchesSearch && matchesDepartment && matchesStatus;
  });return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Employees
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Manage hotel employees and their information.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800"
        >
          + Add Employee
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <div className="rounded-xl bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-3">
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search employees..."
            aria-label="Search employees"
            className={inputClass}
          />

          <select
            value={departmentFilter}
            onChange={(event) =>
              setDepartmentFilter(event.target.value)
            }
            aria-label="Filter by department"
            className={inputClass}
          >
            <option value="ALL">All Departments</option>

            {departments.map((department) => (
              <option key={department} value={department}>
                {department}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by status"
            className={inputClass}
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-slate-500">
            Showing {filteredEmployees.length} of {employees.length} employees
          </p>

          {(search ||  departmentFilter !== "ALL" || statusFilter !== "ALL") && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setDepartmentFilter("ALL");
                setStatusFilter("ALL");
              }}
              className="text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl bg-white p-8 text-center text-slate-500 shadow-sm">
          Loading employees...
        </div>
      ) : filteredEmployees.length === 0 ? (
        <div className="rounded-xl bg-white p-8 text-center text-slate-500 shadow-sm">
          No employees match your search or filters.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left">
              <thead className="bg-slate-50">
                <tr className="border-b border-slate-200">
                  <th className="px-4 py-4 text-sm font-semibold text-slate-600">
                    Employee
                  </th>
                  <th className="px-4 py-4 text-sm font-semibold text-slate-600">
                    Phone
                  </th>
                  <th className="px-4 py-4 text-sm font-semibold text-slate-600">Department
                  </th>
                  <th className="px-4 py-4 text-sm font-semibold text-slate-600">
                    Position
                  </th>
                  <th className="px-4 py-4 text-sm font-semibold text-slate-600">
                    Hire Date
                  </th>
                  <th className="px-4 py-4 text-sm font-semibold text-slate-600">
                    Salary
                  </th>
                  <th className="px-4 py-4 text-sm font-semibold text-slate-600">
                    Status
                  </th>
                  <th className="px-4 py-4 text-sm font-semibold text-slate-600">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {filteredEmployees.map((employee) => (
                  <tr
                    key={employee.id}
                    className="hover:bg-slate-50"
                  >
                    <td className="px-4 py-4 font-medium text-slate-800">
                      {getUserName(employee.user)}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {employee.phone || "-"}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {employee.department || "-"}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {employee.position || "-"}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {employee.hire_date || "-"}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {employee.salary
                        ? Number(employee.salary).toLocaleString()
                        : "-"}
                    </td>

                    <td className="px-4 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-medium ${
                          employee.is_active
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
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
                          className={`rounded-lg px-3 py-1.5 text-xs font-medium disabled:opacity-50 ${
                            employee.is_active
                              ? "bg-amber-100 text-amber-700 hover:bg-amber-200"
                              : "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                          }`}
                        >
                          {employee.is_active ? "Deactivate" : "Rehire"}
                        </button>

                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => openEditModal(employee)}
                          className="rounded-lg bg-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-300 disabled:opacity-50"
                        >
                          Edit
                        </button><button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => {
                            setEmployeeToDelete(employee);
                            setShowDeleteModal(true);
                          }}
                          className="rounded-lg bg-red-100 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-200 disabled:opacity-50"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-800">
                {editingEmployee ? "Edit Employee" : "Add Employee"}
              </h2>

              <button
                type="button"
                onClick={closeModal}
                className="text-2xl text-slate-400 hover:text-slate-700"
                aria-label="Close form"
              >
                ×
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  User
                </label>

                <select
                  name="user"
                  value={form.user}
                  onChange={handleChange}
                  required
                  disabled={!!editingEmployee}
                  className={`${inputClass} disabled:bg-slate-100`}
                >
                  <option value="">Select a user</option>

                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {getUserName(user.id)} - {user.username}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Phone
                  </label>

                  <input
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    required
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    National ID
                  </label>

                  <input
                    name="national_id"
                    value={form.national_id}
                    onChange={handleChange}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Department
                  </label>

                  <input
                    name="department"
                    value={form.department}
                    onChange={handleChange}
                    placeholder="e.g. Reception"
                    className={inputClass}
                  />
                </div><div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Position
                  </label>

                  <input
                    name="position"
                    value={form.position}
                    onChange={handleChange}
                    required
                    placeholder="e.g. Reception Manager"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Hire Date
                  </label>

                  <input
                    type="date"
                    name="hire_date"
                    value={form.hire_date}
                    onChange={handleChange}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Salary
                  </label>

                  <input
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
                  className="h-4 w-4"
                />

                <span className="text-sm font-medium text-slate-700">
                  Active Employee
                </span>
              </label>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Notes
                </label>

                <textarea
                  name="notes"
                  value={form.notes}
                  onChange={handleChange}
                  rows={3}
                  className={inputClass}
                />
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={actionLoading}
                  className="rounded-lg bg-slate-100 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={actionLoading}
                  className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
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
      )}

      {showDeleteModal && employeeToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-xl font-semibold text-slate-800">
              Delete Employee
            </h2>

            <p className="mt-3 text-sm text-slate-600">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-slate-800">
                {getUserName(employeeToDelete.user)}
              </span>
              ?
            </p><div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => {
                  setShowDeleteModal(false);
                  setEmployeeToDelete(null);
                }}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={actionLoading}
                onClick={() => void handleDelete(employeeToDelete.id)}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {actionLoading ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showStatusModal && employeeForStatus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-xl font-semibold text-slate-800">
              {employeeForStatus.is_active
                ? "Deactivate Employee"
                : "Rehire Employee"}
            </h2>

            <p className="mt-3 text-sm text-slate-600">
              Are you sure you want to{" "}
              <span className="font-semibold">
                {employeeForStatus.is_active ? "deactivate" : "rehire"}
              </span>{" "}
              <span className="font-semibold text-slate-800">
                {getUserName(employeeForStatus.user)}
              </span>
              ?
              {employeeForStatus.is_active && (
                <> This employee will no longer be considered active.</>
              )}
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => {
                  setShowStatusModal(false);
                  setEmployeeForStatus(null);
                }}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={actionLoading}
                onClick={() =>
                  void toggleEmployeeStatus(employeeForStatus.id)
                }
                className={`rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50 ${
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