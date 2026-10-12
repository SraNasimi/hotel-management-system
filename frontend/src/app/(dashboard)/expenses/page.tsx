"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useGlobalError } from "@/components/GlobalErrorProvider";

interface Expense {
  id: number;
  title: string;
  category: string;
  amount: string;
  description: string;
  payment_method: string;
  expense_date: string;
  recorded_by: number | null;
  created_at: string;
}

interface PaginatedResponse<T> {
  results: T[];
}

const categories = [
  { value: "SALARY", label: "Salary" },
  { value: "PURCHASE", label: "Purchase" },
  { value: "MAINTENANCE", label: "Maintenance" },
  { value: "FOOD", label: "Food" },
  { value: "UTILITIES", label: "Utilities" },
  { value: "OTHER", label: "Other" },
];

const paymentMethods = [
  { value: "CASH", label: "Cash" },
  { value: "CARD", label: "Card" },
  { value: "TRANSFER", label: "Bank Transfer" },
];

function getExpenseList(
  data: Expense[] | PaginatedResponse<Expense>
): Expense[] {
  if (Array.isArray(data)) {
    return data;
  }

  if (
    data &&
    typeof data === "object" &&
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

export default function ExpensesPage() {
  const { showGlobalError } = useGlobalError();

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [formError, setFormError] = useState("");

  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("OTHER");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CARD");
  const [expenseDate, setExpenseDate] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  // Search & Filter
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");

  const loadExpenses = useCallback(async () => {
    try {
      setLoading(true);

      const data = await apiFetch("/expenses/");

      setExpenses(
        getExpenseList(
          data as Expense[] | PaginatedResponse<Expense>
        )
      );
    } catch (error) {
      showGlobalError(
        getErrorMessage(error, "Failed to load expenses.")
      );
    } finally {
      setLoading(false);
    }
  }, [showGlobalError]);

  useEffect(() => {
    void loadExpenses();
  }, [loadExpenses]);

  function resetForm() {
    setTitle("");
    setCategory("OTHER");
    setAmount("");
    setDescription("");
    setPaymentMethod("CARD");
    setExpenseDate("");
    setEditingId(null);
    setFormError("");
  }

  function startEdit(expense: Expense) {
    setTitle(expense.title);
    setCategory(expense.category);
    setAmount(expense.amount);
    setDescription(expense.description || "");
    setPaymentMethod(expense.payment_method);
    setExpenseDate(expense.expense_date);
    setEditingId(expense.id);
    setFormError("");
    setShowForm(true);
  }

  async function saveExpense() {
    if (saving) return;

    setFormError("");

    // Keep client-side validation errors inside the form.
    if (!title.trim()) {
      setFormError("Please enter a title.");
      return;
    }

    if (!amount.trim()  ||!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      setFormError("Please enter a valid amount.");
      return;
    }

    if (!expenseDate) {
      setFormError("Please select an expense date.");
      return;
    }const payload = {
      title: title.trim(),
      category,
      amount,
      description: description.trim(),
      payment_method: paymentMethod,
      expense_date: expenseDate,
    };

    try {
      setSaving(true);

      if (editingId !== null) {
        await apiFetch(`/expenses/${editingId}/`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch("/expenses/", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }

      resetForm();
      setShowForm(false);

      // Loading errors are handled by loadExpenses itself.
      await loadExpenses();
    } catch (error) {
      showGlobalError(
        getErrorMessage(error, "Failed to save expense.")
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteExpense(id: number) {
    try {
      setActionLoading(id);

      await apiFetch(`/expenses/${id}/`, {
        method: "DELETE",
      });

      setDeleteId(null);

      // Loading errors are handled by loadExpenses itself.
      await loadExpenses();
    } catch (error) {
      showGlobalError(
        getErrorMessage(error, "Failed to delete expense.")
      );
    } finally {
      setActionLoading(null);
    }
  }

  function formatCategory(value: string) {
    const item = categories.find(
      (category) => category.value === value
    );

    return item ? item.label : value;
  }

  function formatPaymentMethod(value: string) {
    const item = paymentMethods.find(
      (method) => method.value === value
    );

    return item ? item.label : value;
  }

  const filteredExpenses = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return expenses.filter((expense) => {
      const matchesSearch =
        expense.title.toLowerCase().includes(searchText) ||
        (expense.description || "").toLowerCase().includes(searchText);

      const matchesCategory =
        categoryFilter === "ALL" ||
        expense.category === categoryFilter;

      const matchesPayment =
        paymentFilter === "ALL" ||
        expense.payment_method === paymentFilter;

      return matchesSearch && matchesCategory && matchesPayment;
    });
  }, [expenses, search, categoryFilter, paymentFilter]);

  const totalExpenses = useMemo(
    () =>
      expenses.reduce(
        (total, expense) => total + Number(expense.amount || 0),
        0
      ),
    [expenses]
  );

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Expenses
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Manage hotel expenses and payments.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}
          className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
        >
          + Add Expense
        </button>
      </div>

      <div className="rounded-xl bg-white p-5 shadow-sm">
        <p className="text-sm text-slate-500">
          Total Expenses
        </p>

        <p className="mt-2 text-2xl font-bold text-slate-800">
          {totalExpenses.toLocaleString()}
        </p>
      </div>

      {showForm && (
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-800">
              {editingId !== null ? "Edit Expense" : "New Expense"}
            </h2>

            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="text-sm text-slate-500 hover:text-slate-800"
            >
              Cancel
            </button>
          </div>{formError && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {formError}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Title
              </label>

              <input
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-slate-500"
                placeholder="e.g. Electricity bill"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Amount
              </label>

              <input
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-slate-500"
                placeholder="0"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Category
              </label>

              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-slate-500"
              >
                {categories.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Payment Method
              </label>

              <select
                value={paymentMethod}
                onChange={(event) => setPaymentMethod(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-slate-500"
              >
                {paymentMethods.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Expense Date
              </label>

              <input
                type="date"
                value={expenseDate}
                onChange={(event) => setExpenseDate(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-slate-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Description
              </label>

              <input
                type="text"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-slate-500"
                placeholder="Optional"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={saveExpense}className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving
                ? "Saving..."
                : editingId !== null
                  ? "Save Changes"
                  : "Add Expense"}
            </button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-xl bg-white shadow-sm">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">
            Loading expenses...
          </div>
        ) : (
          <>
            <div className="border-b border-slate-200 p-4">
              <div className="grid gap-3 md:grid-cols-3">
                <input
                  type="text"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search by title or description..."
                  aria-label="Search expenses"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-500"
                />

                <select
                  value={categoryFilter}
                  onChange={(event) => setCategoryFilter(event.target.value)}
                  aria-label="Filter by category"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-500"
                >
                  <option value="ALL">All Categories</option>

                  {categories.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>

                <select
                  value={paymentFilter}
                  onChange={(event) => setPaymentFilter(event.target.value)}
                  aria-label="Filter by payment method"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-500"
                >
                  <option value="ALL">All Payment Methods</option>

                  {paymentMethods.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredExpenses.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">
                No expenses found.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left">
                  <thead className="border-b border-slate-200 bg-slate-50">
                    <tr>
                      <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">
                        Title
                      </th>

                      <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">
                        Category
                      </th>

                      <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">
                        Amount
                      </th>

                      <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">
                        Payment
                      </th>

                      <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">
                        Date
                      </th>

                      <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">
                        Actions
                      </th>
                    </tr>
                  </thead><tbody className="divide-y divide-slate-100">
                    {filteredExpenses.map((expense) => (
                      <tr key={expense.id} className="hover:bg-slate-50">
                        <td className="px-4 py-4">
                          <div className="font-medium text-slate-800">
                            {expense.title}
                          </div>

                          {expense.description && (
                            <div className="mt-1 text-xs text-slate-500">
                              {expense.description}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-4 text-sm text-slate-600">
                          {formatCategory(expense.category)}
                        </td>

                        <td className="px-4 py-4 text-sm font-semibold text-slate-800">
                          {Number(expense.amount).toLocaleString()}
                        </td>

                        <td className="px-4 py-4 text-sm text-slate-600">
                          {formatPaymentMethod(expense.payment_method)}
                        </td>

                        <td className="px-4 py-4 text-sm text-slate-600">
                          {expense.expense_date}
                        </td>

                        <td className="px-4 py-4">
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={actionLoading === expense.id}
                              onClick={() => startEdit(expense)}
                              className="rounded-lg bg-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-300 disabled:opacity-50"
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              disabled={actionLoading === expense.id}
                              onClick={() => setDeleteId(expense.id)}
                              className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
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
            )}
          </>
        )}
      </div>

      {deleteId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-expense-title"
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
          >
            <h2
              id="delete-expense-title"
              className="text-lg font-semibold text-slate-800"
            >
              Delete Expense
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Are you sure you want to delete this expense?
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={actionLoading !== null}
                onClick={() => setDeleteId(null)}
                className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={actionLoading === deleteId}onClick={() => void deleteExpense(deleteId)}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {actionLoading === deleteId
                  ? "Deleting..."
                  : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}