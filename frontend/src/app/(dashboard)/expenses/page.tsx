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

function formatAmount(value: number | string): string {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return "0";
  }

  return amount.toLocaleString(undefined, {
    maximumFractionDigits: 2,
  });
}

function formatExpenseDate(value: string): string {
  if (!value) return "-";

  const parts = value.split("-");

  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  return value;
}

export default function ExpensesPage() {
  const { showGlobalError } = useGlobalError();

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [formError, setFormError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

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
        getExpenseList(data as Expense[] | PaginatedResponse<Expense>)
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

    setFormError("");if (!title.trim()) {
      setFormError("Please enter a title.");
      return;
    }

    if (
      !amount.trim() ||
      !Number.isFinite(Number(amount)) ||
      Number(amount) <= 0
    ) {
      setFormError("Please enter a valid amount.");
      return;
    }

    if (!expenseDate) {
      setFormError("Please select an expense date.");
      return;
    }

    const payload = {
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
      (categoryItem) => categoryItem.value === value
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
        (expense.title || "").toLowerCase().includes(searchText) ||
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

  const averageExpense = expenses.length
    ? totalExpenses / expenses.length
    : 0;

  const hasFilters = Boolean(
    search.trim() ||
    categoryFilter !== "ALL" ||
    paymentFilter !== "ALL"
  );

  function clearFilters() {
    setSearch("");
    setCategoryFilter("ALL");
    setPaymentFilter("ALL");
  }

  const stats = [
    {
      title: "Total Expenses",
      value: formatAmount(totalExpenses),
      description: "Total recorded spending",
      icon: "💰",
      iconStyle: "bg-blue-50 text-blue-600",
    },
    {
      title: "Expense Records",
      value: expenses.length.toLocaleString(),
      description: "All recorded expenses",
      icon: "📋",
      iconStyle: "bg-violet-50 text-violet-600",
    },
    {
      title: "Average Expense",
      value: formatAmount(averageExpense),
      description: "Average amount per record",
      icon: "📊",
      iconStyle: "bg-emerald-50 text-emerald-600",
    },
  ];

  return (
    <main className="min-h-full bg-slate-50/50 p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="mb-1 text-sm text-slate-500">
              Hotel Operations
            </p><h1 className="text-3xl font-bold tracking-tight text-slate-800">
              Expenses
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Manage hotel expenses and payments.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            <span className="text-lg leading-none">+</span>
            Add Expense
          </button>
        </div>

        {/* Statistics */}
        <section
          aria-label="Expense statistics"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
        >
          {stats.map((stat) => (
            <div
              key={stat.title}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-500">
                    {stat.title}
                  </p>

                  <p
                    className="mt-3 break-words text-2xl font-bold tracking-tight text-slate-800"
                    title={stat.value}
                  >
                    {stat.value}
                  </p>

                  <p className="mt-2 text-xs text-slate-400">
                    {stat.description}
                  </p>
                </div>

                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-xl ${stat.iconStyle}`}
                >
                  {stat.icon}
                </div>
              </div>
            </div>
          ))}
        </section>

        {/* Add / Edit Form */}
        {/* Add / Edit Expense Modal */}
{showForm && (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"
    onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) {
        resetForm();
        setShowForm(false);
      }
    }}
  >
    <section
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-form-title"
      className="my-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
    >
      {/* Modal Header */}
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
        <div>
          <h2
            id="expense-form-title"
            className="text-lg font-semibold text-slate-800"
          >
            {editingId !== null ? "Edit Expense" : "New Expense"}
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Enter the expense details below.
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => {
            resetForm();
            setShowForm(false);
          }}
          aria-label="Close expense form"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
        >
          ×
        </button>
      </div>

      {/* Modal Body */}
      <div className="max-h-[calc(100vh-10rem)] overflow-y-auto p-5 sm:p-6">
        {formError && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {formError}
          </div>
        )}

        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label
              htmlFor="expense-title"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Title
            </label>

            <input
              id="expense-title"
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Electricity bill"
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="expense-amount"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Amount
            </label>

            <input
              id="expense-amount"
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="0"
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="expense-category"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Category
            </label>

            <select
              id="expense-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
            >
              {categories.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div><div>
            <label
              htmlFor="expense-payment-method"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Payment Method
            </label>

            <select
              id="expense-payment-method"
              value={paymentMethod}
              onChange={(event) => setPaymentMethod(event.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
            >
              {paymentMethods.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="expense-date"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Expense Date
            </label>

            <input
              id="expense-date"
              type="date"
              value={expenseDate}
              onChange={(event) => setExpenseDate(event.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="expense-description"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Description
            </label>

            <input
              id="expense-description"
              type="text"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Optional"
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
            />
          </div>
        </div>

        {/* Modal Actions */}
        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              resetForm();
              setShowForm(false);
            }}
            className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={saveExpense}
            className="rounded-lg bg-slate-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving
              ? "Saving..."
              : editingId !== null
                ? "Save Changes"
                : "Add Expense"}
          </button>
        </div>
      </div>
    </section>
  </div>
)}
        {/* Search & Filter — matching Rooms */}
        <section className="rounded-2xl border border-slate-200 bg-white">
          <button
            type="button"
            onClick={() => setShowFilters((previous) => !previous)}
            aria-expanded={showFilters}
            className="flex w-full items-center justify-between px-5 py-4 text-left"
          >
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-slate-700">
                🔍 Search & Filter
              </span>

              {hasFilters && (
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
            <div className="border-t border-slate-100 px-5 py-5">
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label
                    htmlFor="expense-search"
                    className="mb-1.5 block text-xs font-medium text-slate-600"
                  >
                    Search Expense
                  </label>

                  <input
                    id="expense-search"
                    type="text"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Title or description..."
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="expense-category-filter"
                    className="mb-1.5 block text-xs font-medium text-slate-600"
                  >
                    Category
                  </label>

                  <select
                    id="expense-category-filter"value={categoryFilter}
                    onChange={(event) =>
                      setCategoryFilter(event.target.value)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                  >
                    <option value="ALL">All Categories</option>

                    {categories.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="expense-payment-filter"
                    className="mb-1.5 block text-xs font-medium text-slate-600"
                  >
                    Payment Method
                  </label>

                  <select
                    id="expense-payment-filter"
                    value={paymentFilter}
                    onChange={(event) =>
                      setPaymentFilter(event.target.value)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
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

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-slate-500">
                  Showing{" "}
                  <span className="font-medium text-slate-700">
                    {filteredExpenses.length}
                  </span>{" "}
                  of{" "}
                  <span className="font-medium text-slate-700">
                    {expenses.length}
                  </span>{" "}
                  expenses
                </p>

                <div className="flex items-center gap-2">
                  {hasFilters && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                    >
                      Clear Filters
                    </button>
                  )}

                  
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Expense Table */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-2 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-slate-800">
                Expense Records
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                View and manage recorded hotel expenses.
              </p>
            </div>

            {!loading && (
              <span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                {filteredExpenses.length}{" "}
                {filteredExpenses.length === 1 ? "record" : "records"}
              </span>
            )}
          </div>{loading ? (
            <div className="flex items-center gap-3 p-8 text-sm text-slate-500">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
              Loading expenses...
            </div>
          ) : expenses.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl">
                💰
              </div>

              <h3 className="font-semibold text-slate-800">
                No expenses yet
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Start by adding your first hotel expense.
              </p>

              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setShowForm(true);
                }}
                className="mt-5 rounded-lg bg-slate-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
              >
                + Add Expense
              </button>
            </div>
          ) : filteredExpenses.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl">
                🔍
              </div>

              <h3 className="font-semibold text-slate-800">
                No expenses match your filters
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Try changing or clearing your search and filters.
              </p>

              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left">
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr>
                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Title
                    </th>

                    <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Category
                    </th>

                    <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Amount
                    </th>

                    <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Payment
                    </th>

                    <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Date
                    </th>

                    <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredExpenses.map((expense) => (
                    <tr
                      key={expense.id}
                      className="transition hover:bg-slate-50/80"
                    >
                      <td className="px-5 py-4">
                        <div className="font-medium text-slate-800">
                          {expense.title}
                        </div>

                        {expense.description && (
                          <div className="mt-1 max-w-sm text-xs leading-5 text-slate-500">
                            {expense.description}
                          </div>
                        )}
                      </td><td className="px-4 py-4 text-sm text-slate-600">
                        {formatCategory(expense.category)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 text-sm font-semibold text-slate-800">
                        {formatAmount(expense.amount)}
                      </td>

                      <td className="px-4 py-4 text-sm text-slate-600">
                        {formatPaymentMethod(expense.payment_method)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 text-sm text-slate-600">
                        {formatExpenseDate(expense.expense_date)}
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={actionLoading === expense.id}
                            onClick={() => startEdit(expense)}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 disabled:opacity-50"
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            disabled={actionLoading === expense.id}
                            onClick={() => setDeleteId(expense.id)}
                            className="rounded-lg border border-red-100 px-3 py-1.5 text-xs font-medium text-red-600 transition hover:border-red-200 hover:bg-red-50 disabled:opacity-50"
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
        </section>
      </div>

      {/* Delete Confirmation */}
      {deleteId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 px-4 py-6 backdrop-blur-[2px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-expense-title"
            className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-xl">
              🗑️
            </div>

            <h2
              id="delete-expense-title"
              className="text-lg font-semibold text-slate-800"
            >
              Delete Expense
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Are you sure you want to delete this expense? This action
              cannot be undone.
            </p>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={actionLoading !== null}
                onClick={() => setDeleteId(null)}
                className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={actionLoading === deleteId}
                onClick={() => void deleteExpense(deleteId)}
                className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {actionLoading === deleteId ? "Deleting..." : "Delete Expense"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}