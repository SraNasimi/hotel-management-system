"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useGlobalError } from "@/components/GlobalErrorProvider";
import { useLanguage } from "@/i18n/LanguageProvider";
import { toEnglishDigits } from "@/i18n/numbers";
import LocalizedDatePicker from "@/components/common/LocalizedDatePicker";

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
  { value: "SALARY", en: "Salary", fa: "حقوق و دستمزد" },
  { value: "PURCHASE", en: "Purchase", fa: "خرید" },
  { value: "MAINTENANCE", en: "Maintenance", fa: "تعمیر و نگهداری" },
  { value: "FOOD", en: "Food", fa: "مواد غذایی" },
  { value: "UTILITIES", en: "Utilities", fa: "قبوض و خدمات" },
  { value: "OTHER", en: "Other", fa: "سایر" },
];

const paymentMethods = [
  { value: "CASH", en: "Cash", fa: "نقدی" },
  { value: "CARD", en: "Card", fa: "کارت بانکی" },
  { value: "TRANSFER", en: "Bank Transfer", fa: "انتقال بانکی" },
];

const translations = {
  en: {
    operations: "Hotel Operations",
    title: "Expenses",
    subtitle: "Manage hotel expenses and payments.",
    addExpense: "Add Expense",
    totalExpenses: "Total Expenses",
    totalSpending: "Total recorded spending",
    expenseRecords: "Expense Records",
    allRecorded: "All recorded expenses",
    averageExpense: "Average Expense",
    averageRecord: "Average amount per record",
    editExpense: "Edit Expense",
    newExpense: "New Expense",
    enterDetails: "Enter the expense details below.",
    closeForm: "Close expense form",
    expenseTitle: "Title",
    titlePlaceholder: "e.g. Electricity bill",
    amount: "Amount",
    category: "Category",
    paymentMethod: "Payment Method",
    expenseDate: "Expense Date",
    description: "Description",
    optional: "Optional",
    cancel: "Cancel",
    saving: "Saving...",
    saveChanges: "Save Changes",
    searchFilter: "Search & Filter",
    active: "Active",
    searchExpense: "Search Expense",
    searchPlaceholder: "Title or description...",
    allCategories: "All Categories",
    allPaymentMethods: "All Payment Methods",
    showing: "Showing",
    of: "of",
    expenses: "expenses",
    clearFilters: "Clear Filters",
    records: "records",
    record: "record",
    viewManage: "View and manage recorded hotel expenses.",
    loading: "Loading expenses...",
    noExpenses: "No expenses yet",
    firstExpense: "Start by adding your first hotel expense.",
    noMatches: "No expenses match your filters",
    changeFilters: "Try changing or clearing your search and filters.",
    edit: "Edit",
    enterTitle: "Please enter a title.",
    validAmount: "Please enter a valid amount greater than zero.",
    selectDate: "Please select an expense date.",
    requiredFieldsNote: "Fields marked with * are required.",
    loadError: "Failed to load expenses.",
    saveError: "Failed to save expense.",
  },
  fa: {
    operations: "مدیریت عملیات هتل",
    title: "هزینه‌ها",
    subtitle: "مدیریت هزینه‌ها و پرداخت‌های هتل",
    addExpense: "افزودن هزینه",
    totalExpenses: "مجموع هزینه‌ها",
    totalSpending: "مجموع مبالغ ثبت‌شده",
    expenseRecords: "تعداد هزینه‌ها",
    allRecorded: "تمام هزینه‌های ثبت‌شده",
    averageExpense: "میانگین هزینه",
    averageRecord: "میانگین مبلغ هر رکورد",
    editExpense: "ویرایش هزینه",
    newExpense: "هزینه جدید",
    enterDetails: "اطلاعات هزینه را وارد کنید.",
    closeForm: "بستن فرم هزینه",
    expenseTitle: "عنوان",
    titlePlaceholder: "مثلاً قبض برق",
    amount: "مبلغ",
    category: "دسته‌بندی",
    paymentMethod: "روش پرداخت",
    expenseDate: "تاریخ هزینه",
    description: "توضیحات",
    optional: "اختیاری",
    cancel: "انصراف",
    saving: "در حال ذخیره...",
    saveChanges: "ذخیره تغییرات",
    searchFilter: "جستجو و فیلتر",
    active: "فعال",
    searchExpense: "جستجوی هزینه",
    searchPlaceholder: "عنوان یا توضیحات...",
    allCategories: "همه دسته‌بندی‌ها",
    allPaymentMethods: "همه روش‌های پرداخت",
    showing: "نمایش",
    of: "از",
    expenses: "هزینه",
    clearFilters: "پاک کردن فیلترها",
    records: "رکورد",
    record: "رکورد",
    viewManage: "مشاهده و مدیریت هزینه‌های ثبت‌شده هتل",
    loading: "در حال دریافت هزینه‌ها...",
    noExpenses: "هنوز هزینه‌ای ثبت نشده است",
    firstExpense: "برای شروع، اولین هزینه هتل را ثبت کنید.",
    noMatches: "هزینه‌ای با فیلترهای انتخاب‌شده پیدا نشد",
    changeFilters: "عبارت جستجو یا فیلترها را تغییر دهید یا پاک کنید.",
    edit: "ویرایش",
    enterTitle: "لطفاً عنوان هزینه را وارد کنید.",
    validAmount: "لطفاً مبلغ معتبری بزرگ‌تر از صفر وارد کنید.",
    selectDate: "لطفاً تاریخ هزینه را انتخاب کنید.",
    requiredFieldsNote: "فیلدهای ستاره‌دار الزامی هستند.",
    loadError: "دریافت هزینه‌ها ناموفق بود.",
    saveError: "ذخیره هزینه ناموفق بود.",
  },
};

function getExpenseList(
  data: Expense[] | PaginatedResponse<Expense>,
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

function normalizeAmount(value: string): string {
  return toEnglishDigits(value).replace(/[٬,]/g, "").trim();
}

function formatAmount(value: number | string, language: "fa" | "en"): string {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return new Intl.NumberFormat(language === "fa" ? "fa-IR" : "en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(0);
  }

  return new Intl.NumberFormat(language === "fa" ? "fa-IR" : "en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatExpenseDate(value: string, language: "fa" | "en"): string {
  if (!value) return "-";

  const parts = value.split("-");

  if (parts.length !== 3) return value;

  const [year, month, day] = parts.map(Number);
  const date = new Date(year, month - 1, day, 12);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return value;
  }

  return new Intl.DateTimeFormat(
    language === "fa" ? "fa-IR-u-ca-persian" : "en-GB",
    {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    },
  ).format(date);
}

export default function ExpensesPage() {
  const { showGlobalError } = useGlobalError();
  const { language, direction } = useLanguage();

  const isPersian = language === "fa";
  const t = isPersian ? translations.fa : translations.en;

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
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");

  const loadExpenses = useCallback(async () => {
    try {
      setLoading(true);

      const data = await apiFetch("/expenses/");

      setExpenses(
        getExpenseList(data as Expense[] | PaginatedResponse<Expense>),
      );
    } catch (error) {
      showGlobalError(getErrorMessage(error, t.loadError));
    } finally {
      setLoading(false);
    }
  }, [showGlobalError, t.loadError]);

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

    if (!title.trim()) {
      setFormError(t.enterTitle);
      return;
    }

    const normalizedAmount = normalizeAmount(amount);
    const numericAmount = Number(normalizedAmount);

    if (
      !normalizedAmount ||
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0
    ) {
      setFormError(t.validAmount);
      return;
    }

    if (!expenseDate) {
      setFormError(t.selectDate);
      return;
    }

    const payload = {
      title: title.trim(),
      category,
      amount: normalizedAmount,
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
      showGlobalError(getErrorMessage(error, t.saveError));
    } finally {
      setSaving(false);
    }
  }

  function formatCategory(value: string) {
    const item = categories.find(
      (categoryItem) => categoryItem.value === value,
    );
    return item ? (isPersian ? item.fa : item.en) : value;
  }

  function formatPaymentMethod(value: string) {
    const item = paymentMethods.find((method) => method.value === value);
    return item ? (isPersian ? item.fa : item.en) : value;
  }

  const filteredExpenses = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return expenses.filter((expense) => {
      const matchesSearch =
        (expense.title || "").toLowerCase().includes(searchText) ||
        (expense.description || "").toLowerCase().includes(searchText);

      const matchesCategory =
        categoryFilter === "ALL" || expense.category === categoryFilter;

      const matchesPayment =
        paymentFilter === "ALL" || expense.payment_method === paymentFilter;

      return matchesSearch && matchesCategory && matchesPayment;
    });
  }, [expenses, search, categoryFilter, paymentFilter]);

  const totalExpenses = useMemo(
    () =>
      expenses.reduce(
        (total, expense) => total + Number(expense.amount || 0),
        0,
      ),
    [expenses],
  );

  const averageExpense = expenses.length ? totalExpenses / expenses.length : 0;

  const hasFilters = Boolean(
    search.trim() || categoryFilter !== "ALL" || paymentFilter !== "ALL",
  );

  function clearFilters() {
    setSearch("");
    setCategoryFilter("ALL");
    setPaymentFilter("ALL");
  }

  const stats = [
    {
      title: t.totalExpenses,
      value: formatAmount(totalExpenses, language),
      description: t.totalSpending,
      icon: "💰",
      iconStyle: "bg-blue-50 text-blue-600",
    },
    {
      title: t.expenseRecords,
      value: formatAmount(expenses.length, language),
      description: t.allRecorded,
      icon: "📋",
      iconStyle: "bg-violet-50 text-violet-600",
    },
    {
      title: t.averageExpense,
      value: formatAmount(averageExpense, language),
      description: t.averageRecord,
      icon: "📊",
      iconStyle: "bg-emerald-50 text-emerald-600",
    },
  ];

  const inputClass =
    "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100";

  const labelClass = "mb-1.5 block text-sm font-medium text-slate-700";

  return (
    <main dir={direction} className="min-h-full bg-slate-50/50 p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="mb-1 text-sm text-slate-500">{t.operations}</p>
            <h1 className="text-3xl font-bold tracking-tight text-slate-800">
              {t.title}
            </h1>
            <p className="mt-2 text-sm text-slate-500">{t.subtitle}</p>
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
            {t.addExpense}
          </button>
        </div>

        {/* Statistics */}
        <section
          aria-label={t.totalExpenses}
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
                    {editingId !== null ? t.editExpense : t.newExpense}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {t.enterDetails}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    resetForm();
                    setShowForm(false);
                  }}
                  aria-label={t.closeForm}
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

                <p className="mb-4 text-xs text-slate-500">
                  {t.requiredFieldsNote}
                </p>

                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <label htmlFor="expense-title" className={labelClass}>
                      {t.expenseTitle} <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="expense-title"
                      type="text"
                      required
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      placeholder={t.titlePlaceholder}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="expense-amount" className={labelClass}>
                      {t.amount} <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="expense-amount"
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      required
                      value={amount}
                      onChange={(event) => setAmount(event.target.value)}
                      placeholder="0"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="expense-category" className={labelClass}>
                      {t.category} <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="expense-category"
                      required
                      value={category}
                      onChange={(event) => setCategory(event.target.value)}
                      className={inputClass}
                    >
                      {categories.map((item) => (
                        <option key={item.value} value={item.value}>
                          {isPersian ? item.fa : item.en}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="expense-payment-method"
                      className={labelClass}
                    >
                      {t.paymentMethod} <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="expense-payment-method"
                      required
                      value={paymentMethod}
                      onChange={(event) => setPaymentMethod(event.target.value)}
                      className={inputClass}
                    >
                      {paymentMethods.map((item) => (
                        <option key={item.value} value={item.value}>
                          {isPersian ? item.fa : item.en}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="expense-date" className={labelClass}>
                      {t.expenseDate} <span className="text-red-500">*</span>
                    </label>
                    <LocalizedDatePicker
                      value={expenseDate}
                      onChange={setExpenseDate}
                      required
                      placeholder={
                        isPersian ? "انتخاب تاریخ هزینه" : "Select expense date"
                      }
                      className="w-full"
                    />
                  </div>

                  <div>
                    <label htmlFor="expense-description" className={labelClass}>
                      {t.description}
                    </label>
                    <input
                      id="expense-description"
                      type="text"
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      placeholder={t.optional}
                      className={inputClass}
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
                    {t.cancel}
                  </button>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={saveExpense}
                    className="rounded-lg bg-slate-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving
                      ? t.saving
                      : editingId !== null
                        ? t.saveChanges
                        : t.addExpense}
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* Search & Filter */}
        <section className="rounded-2xl border border-slate-200 bg-white">
          <button
            type="button"
            onClick={() => setShowFilters((previous) => !previous)}
            aria-expanded={showFilters}
            className="flex w-full items-center justify-between px-5 py-4 text-start"
          >
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-slate-700">
                🔍 {t.searchFilter}
              </span>

              {hasFilters && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                  {t.active}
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
                    {t.searchExpense}
                  </label>
                  <input
                    id="expense-search"
                    type="text"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={t.searchPlaceholder}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    htmlFor="expense-category-filter"
                    className="mb-1.5 block text-xs font-medium text-slate-600"
                  >
                    {t.category}
                  </label>
                  <select
                    id="expense-category-filter"
                    value={categoryFilter}
                    onChange={(event) => setCategoryFilter(event.target.value)}
                    className={inputClass}
                  >
                    <option value="ALL">{t.allCategories}</option>
                    {categories.map((item) => (
                      <option key={item.value} value={item.value}>
                        {isPersian ? item.fa : item.en}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="expense-payment-filter"
                    className="mb-1.5 block text-xs font-medium text-slate-600"
                  >
                    {t.paymentMethod}
                  </label>
                  <select
                    id="expense-payment-filter"
                    value={paymentFilter}
                    onChange={(event) => setPaymentFilter(event.target.value)}
                    className={inputClass}
                  >
                    <option value="ALL">{t.allPaymentMethods}</option>
                    {paymentMethods.map((item) => (
                      <option key={item.value} value={item.value}>
                        {isPersian ? item.fa : item.en}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-slate-500">
                  {t.showing}{" "}
                  <span className="font-medium text-slate-700">
                    {formatAmount(filteredExpenses.length, language)}
                  </span>{" "}
                  {t.of}{" "}
                  <span className="font-medium text-slate-700">
                    {formatAmount(expenses.length, language)}
                  </span>{" "}
                  {t.expenses}
                </p>

                {hasFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                  >
                    {t.clearFilters}
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Expense Table */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-2 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-slate-800">
                {t.expenseRecords}
              </h2>
              <p className="mt-1 text-xs text-slate-500">{t.viewManage}</p>
            </div>

            {!loading && (
              <span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                {formatAmount(filteredExpenses.length, language)}{" "}
                {filteredExpenses.length === 1 && !isPersian
                  ? t.record
                  : t.records}
              </span>
            )}
          </div>

          {loading ? (
            <div className="flex items-center gap-3 p-8 text-sm text-slate-500">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
              {t.loading}
            </div>
          ) : expenses.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl">
                💰
              </div>
              <h3 className="font-semibold text-slate-800">{t.noExpenses}</h3>
              <p className="mt-2 text-sm text-slate-500">{t.firstExpense}</p>
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setShowForm(true);
                }}
                className="mt-5 rounded-lg bg-slate-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700"
              >
                + {t.addExpense}
              </button>
            </div>
          ) : filteredExpenses.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl">
                🔍
              </div>
              <h3 className="font-semibold text-slate-800">{t.noMatches}</h3>
              <p className="mt-2 text-sm text-slate-500">{t.changeFilters}</p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
              >
                {t.clearFilters}
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-start">
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr>
                    {[
                      t.expenseTitle,
                      t.category,
                      t.amount,
                      t.paymentMethod,
                      t.expenseDate,
                      t.edit,
                    ].map((heading) => (
                      <th
                        key={heading}
                        className="px-5 py-3.5 text-start text-xs font-semibold text-slate-500"
                      >
                        {heading}
                      </th>
                    ))}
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
                      </td>

                      <td className="px-4 py-4 text-sm text-slate-600">
                        {formatCategory(expense.category)}
                      </td>

                      <td
                        dir="ltr"
                        className="whitespace-nowrap px-4 py-4 text-start text-sm font-semibold text-slate-800"
                      >
                        {formatAmount(expense.amount, language)}
                      </td>

                      <td className="px-4 py-4 text-sm text-slate-600">
                        {formatPaymentMethod(expense.payment_method)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 text-sm text-slate-600">
                        {formatExpenseDate(expense.expense_date, language)}
                      </td>

                      <td className="px-4 py-4">
                        <button
                          type="button"
                          onClick={() => startEdit(expense)}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-100"
                        >
                          {t.edit}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
