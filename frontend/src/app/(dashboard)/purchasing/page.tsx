"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { jwtDecode } from "jwt-decode";
import { apiFetch } from "@/lib/api";
import { useGlobalError } from "@/components/GlobalErrorProvider";
import { useLanguage } from "@/i18n/LanguageProvider";
import { formatNumber } from "@/i18n/numbers";

type UserRole =
  | "MANAGER"
  | "RECEPTION"
  | "HOUSEKEEPING"
  | "MAINTENANCE"
  | "INVENTORY"
  | string;

type PurchaseTab = "ACTIVE" | "HISTORY";

interface InventoryItem {
  id: number;
  name: string;
  unit: string;
  quantity: number;
}

interface Purchase {
  id: number;
  item: number;
  quantity: number;
  requested_by: number | null;
  priority: string;
  status: string;
  reason: string;
  created_at: string;
  approved_at: string | null;
  completed_at: string | null;
}

interface DecodedToken {
  username?: string;
  role?: UserRole;
}

interface ListResponse<T> {
  results: T[];
}

function getList<T>(data: T[] | ListResponse<T>): T[] {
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

const inputClass =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100";

const buttonClass =
  "inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50";

function getPriorityLabel(value: string, isFa: boolean) {
  const labels: Record<string, [string, string]> = {
    LOW: ["Low", "کم"],
    MEDIUM: ["Medium", "متوسط"],
    HIGH: ["High", "زیاد"],
    URGENT: ["Urgent", "فوری"],
  };
  return labels[value]?.[isFa ? 1 : 0] ?? value.replaceAll("_", " ");
}

function getStatusLabel(value: string, isFa: boolean) {
  const labels: Record<string, [string, string]> = {
    PENDING: ["Pending", "در انتظار"],
    APPROVED: ["Approved", "تأییدشده"],
    REJECTED: ["Rejected", "ردشده"],
    COMPLETED: ["Completed", "تکمیل‌شده"],
  };
  return labels[value]?.[isFa ? 1 : 0] ?? value.replaceAll("_", " ");
}

function getStatusClass(status: string) {
  switch (status) {
    case "PENDING":
      return "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200";
    case "APPROVED":
      return "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200";
    case "REJECTED":
      return "bg-red-50 text-red-700 ring-1 ring-inset ring-red-200";
    case "COMPLETED":
      return "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

function getPriorityClass(priority: string) {
  switch (priority) {
    case "LOW":
      return "bg-slate-100 text-slate-600";
    case "MEDIUM":
      return "bg-blue-50 text-blue-700";
    case "HIGH":
      return "bg-orange-50 text-orange-700";
    case "URGENT":
      return "bg-red-50 text-red-700";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

function formatDate(value: string | null, language: string) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString(language === "fa" ? "fa-IR" : "en-US");
}

export default function PurchasingPage() {
  const { showGlobalError } = useGlobalError();
  const { language, direction } = useLanguage();
  const isFa = language === "fa";
  const t = (en: string, fa: string) => (isFa ? fa : en);
  const number = (value: number) => formatNumber(value, language);

  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [role, setRole] = useState<UserRole | null>(null);
  const [roleLoaded, setRoleLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [rejectPurchaseId, setRejectPurchaseId] = useState<number | null>(null);
  const [editingPurchase, setEditingPurchase] = useState<Purchase | null>(null);
  const [viewingPurchase, setViewingPurchase] = useState<Purchase | null>(null);
  const [itemId, setItemId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [reason, setReason] = useState("");
  const [activeTab, setActiveTab] = useState<PurchaseTab>("ACTIVE");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");

  const isManager = role === "MANAGER";
  const canCreateRequest = isManager || role === "INVENTORY";
  const canEditRequests = isManager || role === "INVENTORY";

  useEffect(() => {
    try {
      const token = localStorage.getItem("access_token");
      if (!token) {
        setRole(null);
        return;
      }
      const decoded = jwtDecode<DecodedToken>(token);
      setRole(decoded.role ?? null);
    } catch {
      setRole(null);
    } finally {
      setRoleLoaded(true);
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [purchaseData, inventoryData] = await Promise.all([
        apiFetch("/purchases/"),
        apiFetch("/inventory-items/"),
      ]);
      setPurchases(
        getList(purchaseData as Purchase[] | ListResponse<Purchase>),
      );
      setInventoryItems(
        getList(inventoryData as InventoryItem[] | ListResponse<InventoryItem>),
      );
    } catch (error) {
      showGlobalError(
        error instanceof Error && error.message.trim()
          ? error.message
          : t(
              "Failed to load purchasing data.",
              "بارگذاری اطلاعات خرید ناموفق بود.",
            ),
      );
    } finally {
      setLoading(false);
    }
  }, [showGlobalError]);

  useEffect(() => {
    if (roleLoaded && role) void loadData();
  }, [roleLoaded, role, loadData]);

  const getItemName = useCallback(
    (id: number) => {
      const item = inventoryItems.find((entry) => entry.id === id);
      return item ? item.name : `Item #${id}`;
    },
    [inventoryItems],
  );

  const tabPurchases = useMemo(
    () =>
      purchases.filter((purchase) =>
        activeTab === "ACTIVE"
          ? purchase.status === "PENDING" || purchase.status === "APPROVED"
          : purchase.status === "COMPLETED" || purchase.status === "REJECTED",
      ),
    [purchases, activeTab],
  );

  const filteredPurchases = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return tabPurchases.filter((purchase) => {
      const itemName = getItemName(purchase.item).toLowerCase();
      const reasonText = (purchase.reason || "").toLowerCase();
      const matchesSearch =
        !normalizedSearch ||
        itemName.includes(normalizedSearch) ||
        reasonText.includes(normalizedSearch);
      const matchesStatus =
        statusFilter === "ALL" || purchase.status === statusFilter;
      const matchesPriority =
        priorityFilter === "ALL" || purchase.priority === priorityFilter;
      return matchesSearch && matchesStatus && matchesPriority;
    });
  }, [tabPurchases, getItemName, search, statusFilter, priorityFilter]);

  const stats = useMemo(
    () => ({
      total: purchases.length,
      pending: purchases.filter((p) => p.status === "PENDING").length,
      approved: purchases.filter((p) => p.status === "APPROVED").length,
      completed: purchases.filter((p) => p.status === "COMPLETED").length,
    }),
    [purchases],
  );

  const activeCount = useMemo(
    () =>
      purchases.filter((p) => p.status === "PENDING" || p.status === "APPROVED")
        .length,
    [purchases],
  );

  const historyCount = useMemo(
    () =>
      purchases.filter(
        (p) => p.status === "COMPLETED" || p.status === "REJECTED",
      ).length,
    [purchases],
  );

  const hasFilters = Boolean(
    search.trim() || statusFilter !== "ALL" || priorityFilter !== "ALL",
  );

  function clearFilters() {
    setSearch("");
    setStatusFilter("ALL");
    setPriorityFilter("ALL");
  }

  function changeTab(tab: PurchaseTab) {
    setActiveTab(tab);
    clearFilters();
    setError("");
    setSuccess("");
  }

  function resetForm() {
    setItemId("");
    setQuantity("");
    setPriority("MEDIUM");
    setReason("");
    setError("");
  }

  function closeForm() {
    if (creating) return;
    setShowForm(false);
    setEditingPurchase(null);
    resetForm();
  }

  function openEditForm(purchase: Purchase) {
    if (!canEditRequests || purchase.status !== "PENDING") return;
    setEditingPurchase(purchase);
    setItemId(String(purchase.item));
    setQuantity(String(purchase.quantity));
    setPriority(purchase.priority);
    setReason(purchase.reason || "");
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  async function savePurchase() {
    if (!canCreateRequest) {
      setError(
        t(
          "You do not have permission to manage purchase requests.",
          "شما مجوز مدیریت درخواست‌های خرید را ندارید.",
        ),
      );
      return;
    }
    setError("");
    setSuccess("");
    if (!itemId) {
      setError(t("Please select an item.", "لطفاً یک کالا انتخاب کنید."));
      return;
    }
    const parsedQuantity = Number(quantity);
    if (
      !quantity.trim() ||
      !Number.isFinite(parsedQuantity) ||
      parsedQuantity <= 0
    ) {
      setError(
        t(
          "Please enter a valid quantity greater than zero.",
          "لطفاً مقدار معتبری بزرگ‌تر از صفر وارد کنید.",
        ),
      );
      return;
    }
    const currentEditingPurchase = editingPurchase;
    const isEditing = currentEditingPurchase !== null;
    if (
      isEditing &&
      (!canEditRequests || currentEditingPurchase.status !== "PENDING")
    ) {
      setError(
        t(
          "Only pending purchase requests can be edited.",
          "فقط درخواست‌های خرید در انتظار قابل ویرایش هستند.",
        ),
      );
      return;
    }
    try {
      setCreating(true);
      const payload = {
        item: Number(itemId),
        quantity: parsedQuantity,
        priority,
        reason: reason.trim(),
      };
      if (currentEditingPurchase) {
        await apiFetch(`/purchases/${currentEditingPurchase.id}/`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch("/purchases/", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      setShowForm(false);
      setEditingPurchase(null);
      resetForm();
      setActiveTab("ACTIVE");
      clearFilters();
      await loadData();
      setSuccess(
        isEditing
          ? t(
              "Purchase request updated successfully.",
              "درخواست خرید با موفقیت ویرایش شد.",
            )
          : t(
              "Purchase request created successfully.",
              "درخواست خرید با موفقیت ثبت شد.",
            ),
      );
    } catch (error) {
      showGlobalError(
        error instanceof Error && error.message.trim()
          ? error.message
          : isEditing
            ? t(
                "Failed to update purchase request.",
                "ویرایش درخواست خرید ناموفق بود.",
              )
            : t(
                "Failed to create purchase request.",
                "ثبت درخواست خرید ناموفق بود.",
              ),
      );
    } finally {
      setCreating(false);
    }
  }

  async function handlePurchaseAction(
    purchaseId: number,
    action: "approve" | "reject" | "complete",
  ): Promise<boolean> {
    if (!isManager) {
      setError(
        t(
          "Only managers can perform this action.",
          "فقط مدیران می‌توانند این عملیات را انجام دهند.",
        ),
      );
      return false;
    }
    setError("");
    setSuccess("");
    try {
      setActionLoading(purchaseId);
      await apiFetch(`/purchases/${purchaseId}/${action}/`, { method: "POST" });
      if (action === "reject" || action === "complete") {
        setActiveTab("HISTORY");
        clearFilters();
      }
      await loadData();
      const messages = {
        approve: t(
          "Purchase request approved successfully.",
          "درخواست خرید با موفقیت تأیید شد.",
        ),
        reject: t(
          "Purchase request rejected successfully.",
          "درخواست خرید با موفقیت رد شد.",
        ),
        complete: t(
          "Purchase request completed successfully.",
          "درخواست خرید با موفقیت تکمیل شد.",
        ),
      };
      setSuccess(messages[action]);
      return true;
    } catch (error) {
      showGlobalError(
        error instanceof Error && error.message.trim()
          ? error.message
          : t(
              "Failed to update purchase request.",
              "به‌روزرسانی درخواست خرید ناموفق بود.",
            ),
      );
      return false;
    } finally {
      setActionLoading(null);
    }
  }

  if (!roleLoaded || loading) {
    return (
      <main dir={direction} className="p-6 lg:p-8">
        <div className="mx-auto max-w-7xl">
          <p className="text-sm text-slate-500">
            {t("Loading purchasing data...", "در حال بارگذاری اطلاعات خرید...")}
          </p>
        </div>
      </main>
    );
  }

  if (!role) {
    return (
      <main dir={direction} className="p-6 lg:p-8">
        <div className="mx-auto max-w-7xl rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          {t(
            "Unable to identify your role. Please sign in again.",
            "تشخیص نقش کاربری ممکن نیست. لطفاً دوباره وارد شوید.",
          )}
        </div>
      </main>
    );
  }

  if (!canCreateRequest) {
    return (
      <main dir={direction} className="p-6 lg:p-8">
        <div className="mx-auto max-w-7xl rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          {t(
            "You do not have permission to access Purchasing.",
            "شما مجوز دسترسی به بخش خرید را ندارید.",
          )}
        </div>
      </main>
    );
  }

  return (
    <main dir={direction} className="min-h-full p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="mb-1 text-sm text-slate-500">
              {t("Hotel Operations", "عملیات هتل")}
            </p>
            <h1 className="text-3xl font-bold text-slate-800">
              {t("Purchasing", "خرید")}
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              {t(
                "Manage purchase requests, approvals, and order status.",
                "درخواست‌های خرید، تأییدها و وضعیت سفارش‌ها را مدیریت کنید.",
              )}
            </p>
          </div>
          {canCreateRequest && (
            <button
              type="button"
              onClick={() => {
                setEditingPurchase(null);
                resetForm();
                setShowForm(true);
              }}
              className={`${buttonClass} bg-slate-900 text-white hover:bg-slate-800`}
            >
              <span
                className={
                  isFa
                    ? "ml-2 text-lg leading-none"
                    : "mr-2 text-lg leading-none"
                }
              >
                +
              </span>
              {t("New Purchase Request", "درخواست خرید جدید")}
            </button>
          )}
        </div>

        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              label: t("Total Requests", "کل درخواست‌ها"),
              value: stats.total,
              icon: "📋",
              color: "bg-slate-100",
            },
            {
              label: t("Pending", "در انتظار"),
              value: stats.pending,
              icon: "⏳",
              color: "bg-amber-50",
            },
            {
              label: t("Approved", "تأییدشده"),
              value: stats.approved,
              icon: "✓",
              color: "bg-blue-50",
            },
            {
              label: t("Completed", "تکمیل‌شده"),
              value: stats.completed,
              icon: "✓",
              color: "bg-emerald-50",
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  {stat.label}
                </p>
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-xl text-lg ${stat.color}`}
                >
                  {stat.icon}
                </span>
              </div>
              <p className="mt-4 text-3xl font-bold text-slate-800">
                {number(stat.value)}
              </p>
            </div>
          ))}
        </div>

        <div className="mb-6 border-b border-slate-200">
          <div
            className="flex gap-6"
            role="tablist"
            aria-label={t(
              "Purchase request categories",
              "دسته‌بندی درخواست‌های خرید",
            )}
          >
            <button
              type="button"
              role="tab"
              id="purchasing-active-tab"
              aria-selected={activeTab === "ACTIVE"}
              aria-controls="purchasing-tab-panel"
              onClick={() => changeTab("ACTIVE")}
              className={`relative -mb-px border-b-2 px-1 py-3 text-sm font-semibold transition ${activeTab === "ACTIVE" ? "border-slate-900 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800"}`}
            >
              {t("Active", "فعال")}
              <span
                className={
                  isFa
                    ? "mr-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs"
                    : "ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs"
                }
              >
                {number(activeCount)}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              id="purchasing-history-tab"
              aria-selected={activeTab === "HISTORY"}
              aria-controls="purchasing-tab-panel"
              onClick={() => changeTab("HISTORY")}
              className={`relative -mb-px border-b-2 px-1 py-3 text-sm font-semibold transition ${activeTab === "HISTORY" ? "border-slate-900 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800"}`}
            >
              {t("History", "تاریخچه")}
              <span
                className={
                  isFa
                    ? "mr-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs"
                    : "ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs"
                }
              >
                {number(historyCount)}
              </span>
            </button>
          </div>
        </div>

        <section className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <button
            type="button"
            onClick={() => setShowFilters((previous) => !previous)}
            aria-expanded={showFilters}
            className="flex w-full items-center justify-between px-5 py-4 text-start"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-700">
                🔍 {t("Search & Filter", "جست‌وجو و فیلتر")}
              </span>
              {hasFilters && (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                  {t("Active", "فعال")}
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
                    htmlFor="purchase-search"
                    className="mb-1.5 block text-xs font-medium text-slate-600"
                  >
                    {t("Search", "جست‌وجو")}
                  </label>
                  <input
                    id="purchase-search"
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={t(
                      "Item name or reason...",
                      "نام کالا یا دلیل درخواست...",
                    )}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="purchase-status"
                    className="mb-1.5 block text-xs font-medium text-slate-600"
                  >
                    {t("Status", "وضعیت")}
                  </label>
                  <select
                    id="purchase-status"
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    className={inputClass}
                  >
                    <option value="ALL">
                      {t("All Statuses", "همه وضعیت‌ها")}
                    </option>
                    {activeTab === "ACTIVE" ? (
                      <>
                        <option value="PENDING">
                          {t("Pending", "در انتظار")}
                        </option>
                        <option value="APPROVED">
                          {t("Approved", "تأییدشده")}
                        </option>
                      </>
                    ) : (
                      <>
                        <option value="COMPLETED">
                          {t("Completed", "تکمیل‌شده")}
                        </option>
                        <option value="REJECTED">
                          {t("Rejected", "ردشده")}
                        </option>
                      </>
                    )}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="purchase-priority"
                    className="mb-1.5 block text-xs font-medium text-slate-600"
                  >
                    {t("Priority", "اولویت")}
                  </label>
                  <select
                    id="purchase-priority"
                    value={priorityFilter}
                    onChange={(event) => setPriorityFilter(event.target.value)}
                    className={inputClass}
                  >
                    <option value="ALL">
                      {t("All Priorities", "همه اولویت‌ها")}
                    </option>
                    <option value="LOW">{t("Low", "کم")}</option>
                    <option value="MEDIUM">{t("Medium", "متوسط")}</option>
                    <option value="HIGH">{t("High", "زیاد")}</option>
                    <option value="URGENT">{t("Urgent", "فوری")}</option>
                  </select>
                </div>
              </div>
              {hasFilters && (
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={clearFilters}
                    className={`${buttonClass} border border-slate-200 text-slate-600 hover:bg-slate-50`}
                  >
                    {t("Clear Filters", "پاک‌کردن فیلترها")}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {error && (
          <div
            role="alert"
            className="mb-6 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <p>{error}</p>
            <button
              type="button"
              onClick={() => setError("")}
              aria-label={t("Dismiss error", "بستن پیام خطا")}
              className="shrink-0 text-red-500 hover:text-red-700"
            >
              ✕
            </button>
          </div>
        )}
        {success && (
          <div
            role="status"
            aria-live="polite"
            className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            <p>{success}</p>
            <button
              type="button"
              onClick={() => setSuccess("")}
              aria-label={t("Dismiss success message", "بستن پیام موفقیت")}
              className="text-emerald-600 hover:text-emerald-800"
            >
              ✕
            </button>
          </div>
        )}

        <section
          id="purchasing-tab-panel"
          role="tabpanel"
          aria-labelledby={
            activeTab === "ACTIVE"
              ? "purchasing-active-tab"
              : "purchasing-history-tab"
          }
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
        >
          <div className="flex flex-col gap-1 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-slate-800">
                {activeTab === "ACTIVE"
                  ? t("Active Purchase Requests", "درخواست‌های خرید فعال")
                  : t("Purchase History", "تاریخچه خرید")}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {activeTab === "ACTIVE"
                  ? t(
                      "Requests awaiting approval or completion.",
                      "درخواست‌های در انتظار تأیید یا تکمیل.",
                    )
                  : t(
                      "Completed and rejected purchase requests.",
                      "درخواست‌های خرید تکمیل‌شده و ردشده.",
                    )}
              </p>
            </div>
            <p className="text-sm text-slate-500">
              {t("Showing", "نمایش")} {number(filteredPurchases.length)}{" "}
              {t("of", "از")} {number(tabPurchases.length)}{" "}
              {t("requests", "درخواست")}
            </p>
          </div>

          {filteredPurchases.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mb-3 text-4xl">
                {tabPurchases.length === 0 ? "📦" : "🔍"}
              </div>
              <h3 className="font-semibold text-slate-800">
                {tabPurchases.length === 0
                  ? activeTab === "ACTIVE"
                    ? t(
                        "No active purchase requests",
                        "درخواست خرید فعالی وجود ندارد",
                      )
                    : t(
                        "No purchase history yet",
                        "هنوز سابقه‌ای از خرید وجود ندارد",
                      )
                  : t(
                      "No requests match your filters",
                      "هیچ درخواستی با فیلترهای انتخاب‌شده مطابقت ندارد",
                    )}
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                {tabPurchases.length === 0
                  ? activeTab === "ACTIVE"
                    ? t(
                        "Create a purchase request when your hotel needs supplies.",
                        "هر زمان هتل به ملزومات نیاز داشت، یک درخواست خرید ثبت کنید.",
                      )
                    : t(
                        "Completed and rejected requests will appear here.",
                        "درخواست‌های تکمیل‌شده و ردشده در این بخش نمایش داده می‌شوند.",
                      )
                  : t(
                      "Try changing or clearing the selected filters.",
                      "فیلترها را تغییر دهید یا پاک کنید.",
                    )}
              </p>
              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className={`${buttonClass} mt-4 border border-slate-200 text-slate-700 hover:bg-slate-50`}
                >
                  {t("Clear Filters", "پاک‌کردن فیلترها")}
                </button>
              )}
              {tabPurchases.length === 0 &&
                activeTab === "ACTIVE" &&
                canCreateRequest && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPurchase(null);
                      resetForm();
                      setShowForm(true);
                    }}
                    className={`${buttonClass} mt-4 bg-slate-900 text-white hover:bg-slate-800`}
                  >
                    {t("New Purchase Request", "درخواست خرید جدید")}
                  </button>
                )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table
                className={`w-full min-w-[950px] ${isFa ? "text-right" : "text-left"}`}
              >
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr>
                    {[
                      t("Item", "کالا"),
                      t("Quantity", "مقدار"),
                      t("Priority", "اولویت"),
                      t("Status", "وضعیت"),
                      t("Reason", "دلیل"),
                      t("Created", "تاریخ ثبت"),
                      t("Actions", "عملیات"),
                    ].map((heading) => (
                      <th
                        key={heading}
                        className="px-4 py-3 text-xs font-semibold tracking-wide text-slate-500"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredPurchases.map((purchase) => (
                    <tr
                      key={purchase.id}
                      className="border-b border-slate-100 align-top transition last:border-b-0 hover:bg-slate-50/70"
                    >
                      <td className="px-4 py-4 text-sm font-medium text-slate-900">
                        {getItemName(purchase.item)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-sm text-slate-600">
                        {number(purchase.quantity)}{" "}
                        {inventoryItems.find(
                          (item) => item.id === purchase.item,
                        )?.unit || ""}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${getPriorityClass(purchase.priority)}`}
                        >
                          {getPriorityLabel(purchase.priority, isFa)}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${getStatusClass(purchase.status)}`}
                        >
                          {getStatusLabel(purchase.status, isFa)}
                        </span>
                      </td>
                      <td className="max-w-xs px-4 py-4 text-sm leading-6 text-slate-600">
                        <p className="whitespace-pre-wrap break-words">
                          {purchase.reason || "-"}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-sm text-slate-600">
                        {formatDate(purchase.created_at, language)}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex min-w-32 flex-wrap gap-2">
                          {isManager && purchase.status === "PENDING" && (
                            <>
                              <button
                                type="button"
                                disabled={actionLoading === purchase.id}
                                onClick={() =>
                                  void handlePurchaseAction(
                                    purchase.id,
                                    "approve",
                                  )
                                }
                                className={`${buttonClass} bg-slate-900 px-3 py-1.5 text-xs text-white hover:bg-slate-800`}
                              >
                                {actionLoading === purchase.id
                                  ? t("Processing...", "در حال پردازش...")
                                  : t("Approve", "تأیید")}
                              </button>
                              <button
                                type="button"
                                disabled={actionLoading === purchase.id}
                                onClick={() => {
                                  setError("");
                                  setSuccess("");
                                  setRejectPurchaseId(purchase.id);
                                }}
                                className={`${buttonClass} border border-red-200 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50`}
                              >
                                {t("Reject", "رد")}
                              </button>
                            </>
                          )}
                          {isManager && purchase.status === "APPROVED" && (
                            <button
                              type="button"
                              disabled={actionLoading === purchase.id}
                              onClick={() =>
                                void handlePurchaseAction(
                                  purchase.id,
                                  "complete",
                                )
                              }
                              className={`${buttonClass} bg-emerald-600 px-3 py-1.5 text-xs text-white hover:bg-emerald-700`}
                            >
                              {actionLoading === purchase.id
                                ? t("Processing...", "در حال پردازش...")
                                : t("Complete", "تکمیل")}
                            </button>
                          )}
                          {canEditRequests && purchase.status === "PENDING" && (
                            <button
                              type="button"
                              onClick={() => openEditForm(purchase)}
                              disabled={actionLoading === purchase.id}
                              className={`${buttonClass} border border-slate-200 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50`}
                            >
                              {t("Edit", "ویرایش")}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setViewingPurchase(purchase);
                              setSuccess("");
                            }}
                            className={`${buttonClass} border border-blue-200 px-3 py-1.5 text-xs text-blue-700 hover:bg-blue-50`}
                          >
                            {t("View Status", "مشاهده وضعیت")}
                          </button>
                          {purchase.status === "COMPLETED" && (
                            <span className="text-xs font-medium text-emerald-700">
                              {t("Completed", "تکمیل‌شده")}
                            </span>
                          )}
                          {purchase.status === "REJECTED" && (
                            <span className="text-xs font-medium text-red-600">
                              {t("Rejected", "ردشده")}
                            </span>
                          )}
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

      {showForm && canCreateRequest && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-[2px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeForm();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="purchase-modal-title"
            className="my-auto w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <h2
                  id="purchase-modal-title"
                  className="text-xl font-semibold text-slate-800"
                >
                  {editingPurchase
                    ? t("Edit Purchase Request", "ویرایش درخواست خرید")
                    : t("New Purchase Request", "درخواست خرید جدید")}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {editingPurchase
                    ? t(
                        "Update the pending purchase request.",
                        "اطلاعات درخواست خرید در انتظار را ویرایش کنید.",
                      )
                    : t(
                        "Enter the item and quantity you need.",
                        "کالا و مقدار موردنیاز را وارد کنید.",
                      )}
                </p>
              </div>
              <button
                type="button"
                onClick={closeForm}
                disabled={creating}
                aria-label={t("Close modal", "بستن پنجره")}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              >
                ✕
              </button>
            </div>
            <div className="space-y-5 px-6 py-6">
              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {error}
                </div>
              )}
              <div>
                <label
                  htmlFor="purchase-item"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  {t("Item", "کالا")} <span className="text-red-500">*</span>
                </label>
                <select
                  id="purchase-item"
                  value={itemId}
                  onChange={(event) => setItemId(event.target.value)}
                  className={inputClass}
                  required
                >
                  <option value="">
                    {t("Select an item", "یک کالا انتخاب کنید")}
                  </option>
                  {inventoryItems.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} — {t("Available", "موجودی")}:{" "}
                      {number(item.quantity)} {item.unit}
                    </option>
                  ))}
                </select>
                {inventoryItems.length === 0 && (
                  <p className="mt-2 text-xs text-amber-700">
                    {t(
                      "No inventory items are available to select.",
                      "هیچ کالایی برای انتخاب در انبار موجود نیست.",
                    )}
                  </p>
                )}
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="purchase-quantity"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    {t("Quantity", "مقدار")}{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="purchase-quantity"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={quantity}
                    onChange={(event) => setQuantity(event.target.value)}
                    placeholder={t("Enter quantity", "مقدار را وارد کنید")}
                    className={inputClass}
                    required
                    dir="ltr"
                  />
                </div>
                <div>
                  <label
                    htmlFor="purchase-new-priority"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    {t("Priority", "اولویت")}
                  </label>
                  <select
                    id="purchase-new-priority"
                    value={priority}
                    onChange={(event) => setPriority(event.target.value)}
                    className={inputClass}
                  >
                    <option value="LOW">{t("Low", "کم")}</option>
                    <option value="MEDIUM">{t("Medium", "متوسط")}</option>
                    <option value="HIGH">{t("High", "زیاد")}</option>
                    <option value="URGENT">{t("Urgent", "فوری")}</option>
                  </select>
                </div>
              </div>
              <div>
                <label
                  htmlFor="purchase-reason"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  {t("Reason", "دلیل درخواست")}
                </label>
                <textarea
                  id="purchase-reason"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder={t(
                    "Why is this purchase needed?",
                    "چرا به این خرید نیاز دارید؟",
                  )}
                  rows={3}
                  className={`${inputClass} resize-y`}
                />
              </div>
            </div>
            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 px-6 py-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeForm}
                disabled={creating}
                className={`${buttonClass} border border-slate-200 text-slate-700 hover:bg-slate-50`}
              >
                {t("Cancel", "انصراف")}
              </button>
              <button
                type="button"
                disabled={creating || inventoryItems.length === 0}
                onClick={() => void savePurchase()}
                className={`${buttonClass} bg-slate-900 text-white hover:bg-slate-800`}
              >
                {creating
                  ? t("Saving...", "در حال ذخیره...")
                  : editingPurchase
                    ? t("Save Changes", "ذخیره تغییرات")
                    : t("Create Request", "ثبت درخواست")}
              </button>
            </div>
          </div>
        </div>
      )}

      {viewingPurchase && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-[2px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setViewingPurchase(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="purchase-status-title"
            className="my-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <h2
                  id="purchase-status-title"
                  className="text-xl font-semibold text-slate-800"
                >
                  {t("Purchase Request Details", "جزئیات درخواست خرید")}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {t("Request", "درخواست")} #{number(viewingPurchase.id)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingPurchase(null)}
                aria-label={t("Close details", "بستن جزئیات")}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                ✕
              </button>
            </div>
            <div className="space-y-5 px-6 py-6">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  {t("Current Status", "وضعیت فعلی")}
                </p>
                <span
                  className={`mt-2 inline-flex rounded-full px-3 py-1.5 text-sm font-medium ${getStatusClass(viewingPurchase.status)}`}
                >
                  {getStatusLabel(viewingPurchase.status, isFa)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-slate-500">{t("Item", "کالا")}</p>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {getItemName(viewingPurchase.item)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">
                    {t("Quantity", "مقدار")}
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {number(viewingPurchase.quantity)}{" "}
                    {inventoryItems.find(
                      (item) => item.id === viewingPurchase.item,
                    )?.unit || ""}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">
                    {t("Priority", "اولویت")}
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {getPriorityLabel(viewingPurchase.priority, isFa)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">
                    {t("Requested By", "درخواست‌دهنده")}
                  </p>
                  <p
                    className="mt-1 text-sm font-medium text-slate-800"
                    dir="ltr"
                  >
                    {viewingPurchase.requested_by ?? "-"}
                  </p>
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500">
                  {t("Reason", "دلیل درخواست")}
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-800">
                  {viewingPurchase.reason || "-"}
                </p>
              </div>
              <div className="space-y-3 border-t border-slate-100 pt-4">
                {[
                  [t("Created", "تاریخ ثبت"), viewingPurchase.created_at],
                  [t("Approved", "تاریخ تأیید"), viewingPurchase.approved_at],
                  [t("Completed", "تاریخ تکمیل"), viewingPurchase.completed_at],
                ].map(([label, date]) => (
                  <div key={label} className="flex justify-between gap-4">
                    <span className="text-sm text-slate-500">{label}</span>
                    <span className="text-sm font-medium text-slate-800">
                      {formatDate(date, language)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-end border-t border-slate-100 px-6 py-4">
              <button
                type="button"
                onClick={() => setViewingPurchase(null)}
                className={`${buttonClass} bg-slate-900 text-white hover:bg-slate-800`}
              >
                {t("Close", "بستن")}
              </button>
            </div>
          </div>
        </div>
      )}

      {rejectPurchaseId !== null && isManager && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[2px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setRejectPurchaseId(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reject-purchase-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-xl">
              !
            </div>
            <h2
              id="reject-purchase-title"
              className="mt-4 text-lg font-semibold text-slate-900"
            >
              {t("Reject Purchase Request", "رد درخواست خرید")}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {t(
                "Are you sure you want to reject this purchase request? This action will update its status.",
                "آیا مطمئن هستید که می‌خواهید این درخواست خرید را رد کنید؟ وضعیت درخواست تغییر خواهد کرد.",
              )}
            </p>
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={actionLoading === rejectPurchaseId}
                onClick={() => setRejectPurchaseId(null)}
                className={`${buttonClass} border border-slate-200 text-slate-700 hover:bg-slate-50`}
              >
                {t("Cancel", "انصراف")}
              </button>
              <button
                type="button"
                disabled={actionLoading === rejectPurchaseId}
                onClick={async () => {
                  const succeeded = await handlePurchaseAction(
                    rejectPurchaseId,
                    "reject",
                  );
                  if (succeeded) setRejectPurchaseId(null);
                }}
                className={`${buttonClass} bg-red-600 text-white hover:bg-red-700`}
              >
                {actionLoading === rejectPurchaseId
                  ? t("Processing...", "در حال پردازش...")
                  : t("Confirm Reject", "تأیید رد درخواست")}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
