"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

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

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [employeeToDelete, setEmployeeToDelete] = useState<Employee | null>(null);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [employeeForStatus, setEmployeeForStatus] = useState<Employee | null>(null);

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

  async function loadData() {
    try {
      setLoading(true);
      setError("");

      const [employeesData, usersData] = await Promise.all([
        apiFetch("/employees/"),
        apiFetch("/users/"),
      ]);

      setEmployees(employeesData);
      setUsers(usersData);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load employees"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function openAddModal() {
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
  }

  function handleChange(
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    try {
      setError("");

      const payload = {
        user: Number(form.user),
        phone: form.phone,
        national_id: form.national_id,
        department: form.department,
        position: form.position,
        hire_date: form.hire_date || null,
        salary: form.salary || null,
        is_active: form.is_active,
        notes: form.notes,
      };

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
      setError(
        err instanceof Error ? err.message : "Failed to save employee"
      );
    }
  }

  async function toggleEmployeeStatus(id: number) {
  try {
    setError("");

    const result = await apiFetch(`/employees/${id}/toggle_status/`, {
  method: "POST",
});

console.log("TOGGLE RESULT:", result);
    console.log("TOGGLE RESULT:", result);

    await loadData();
  } catch (err) {
    setError(
      err instanceof Error
        ? err.message
        : "Failed to update employee status"
    );
  }
}

  async function handleDelete(id: number) {
  try {
    setError("");

    await apiFetch(`/employees/${id}/`, {
      method: "DELETE",
    });

    setShowDeleteModal(false);
    setEmployeeToDelete(null);

    await loadData();
  } catch (err) {
    setError(
      err instanceof Error ? err.message : "Failed to delete employee"
    );
  }
}

  function getUserName(userId: number) {
    const user = users.find((item) => item.id === userId);

    if (!user) {
      return `User #${userId}`;
    }

    const fullName = `${user.first_name || ""} ${
      user.last_name || ""
    }`.trim();

    return fullName || user.username;
  }

  return (
    <div className="p-6">
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Employees
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Manage hotel employees and their information
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white transition hover:bg-blue-700"
        >
          + Add Employee
        </button>
      </div>

      {error && (
        <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl bg-white p-8 text-center text-slate-500 shadow-sm">
          Loading employees...
        </div>
      ) : employees.length === 0 ? (
        <div className="rounded-xl bg-white p-8 text-center text-slate-500 shadow-sm">
          No employees found.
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

                  <th className="px-4 py-4 text-sm font-semibold text-slate-600">
                    Department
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

              <tbody>
                {employees.map((employee) => (
                  <tr
                    key={employee.id}
                    className="border-b border-slate-100 last:border-0 hover:bg-slate-50"
                  >
                    <td className="px-4 py-4 font-medium text-slate-800">
                      {getUserName(employee.user)}
                    </td>

                    <td className="px-4 py-4 text-slate-600">
                      {employee.phone || "-"}
                    </td>

                    <td className="px-4 py-4 text-slate-600">
                      {employee.department || "-"}
                    </td>

                    <td className="px-4 py-4 text-slate-600">
                      {employee.position || "-"}
                    </td>

                    <td className="px-4 py-4 text-slate-600">
                      {employee.hire_date || "-"}
                    </td>

                    <td className="px-4 py-4 text-slate-600">
                      {employee.salary
                        ? Number(employee.salary).toLocaleString()
                        : "-"}
                    </td><td className="px-4 py-4">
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
                      <div className="flex gap-2">
                        <button
                        type="button"
                        onClick={() => {
                            setEmployeeForStatus(employee);
                            setShowStatusModal(true)
                        }}
                        className={`rounded-lg px-3 py-2 text-sm font-medium ${
                            employee.is_active
                            ? "bg-amber-100 text-amber-700 hover:bg-amber-200"
                            : "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                        }`}
                        >
                        {employee.is_active ? "Deactivate" : "Rehire"}
                        </button>
                        <button
                          onClick={() => openEditModal(employee)}
                          className="rounded-lg bg-amber-100 px-3 py-1.5 text-sm font-medium text-amber-700 hover:bg-amber-200"
                        >
                          Edit
                        </button>

                        <button
                          onClick={() => {
                            setEmployeeToDelete(employee);
                            setShowDeleteModal(true)
                          }}
                          className="rounded-lg bg-red-100 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-200"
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
              >
                ×
              </button>
            </div>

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
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500 disabled:bg-slate-100"
                >
                  <option value="">Select a user</option>

                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {getUserName(user.id)} - {user.username}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Phone
                </label>

                <input
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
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
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
                />
              </div><div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Department
                  </label>

                  <input
                    name="department"
                    value={form.department}
                    onChange={handleChange}
                    placeholder="e.g. Reception"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Position
                  </label>

                  <input
                    name="position"
                    value={form.position}
                    onChange={handleChange}
                    required
                    placeholder="e.g. Reception Manager"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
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
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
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
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      is_active: e.target.checked,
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
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-lg bg-slate-100 px-5 py-2.5 font-medium text-slate-700 hover:bg-slate-200"
                >
                  Cancel
                </button>

                <button
                  type="submit"className="rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white hover:bg-blue-700"
                >
                  {editingEmployee ? "Save Changes" : "Add Employee"}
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
      </p>

      <div className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          onClick={() => {
            setShowDeleteModal(false);
            setEmployeeToDelete(null);
          }}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>

        <button
          type="button"
          onClick={() => handleDelete(employeeToDelete.id)}
          className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
        >
          Delete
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
          <>
            {" "}
            This employee will no longer be considered an active employee.
          </>
        )}
      </p>

      <div className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          onClick={() => {
            setShowStatusModal(false);
            setEmployeeForStatus(null);
          }}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>

        <button
          type="button"
          onClick={async () => {
            await toggleEmployeeStatus(employeeForStatus.id);
            setShowStatusModal(false);
            setEmployeeForStatus(null);
          }}
          className={`rounded-lg px-4 py-2 text-sm font-medium text-white ${
            employeeForStatus.is_active
              ? "bg-amber-600 hover:bg-amber-700"
              : "bg-emerald-600 hover:bg-emerald-700"
          }`}
        >
          {employeeForStatus.is_active ? "Deactivate" : "Rehire"}
        </button>
      </div>
    </div>
  </div>
)}
    </div>
  );
}