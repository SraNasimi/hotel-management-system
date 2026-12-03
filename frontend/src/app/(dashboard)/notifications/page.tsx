"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useGlobalError } from "@/components/GlobalErrorProvider";
import { useLanguage } from "@/i18n/LanguageProvider";
import { formatNumber } from "@/i18n/numbers";

interface Notification {
  id: number;
  title: string;
  message: string;
  notification_type: string;
  is_read: boolean;
  created_at: string;
}

interface NotificationResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: Notification[];
}

type FilterType = "ALL" | "UNREAD" | "READ";

const notificationTypes: Record<string, { en: string; fa: string }> = {
  FOOD_EXPIRY: { en: "Food Expiry", fa: "انقضای مواد غذایی" },
  LOW_STOCK: { en: "Low Stock", fa: "موجودی کم" },
  MAINTENANCE: { en: "Maintenance", fa: "تعمیر و نگهداری" },
  HOUSEKEEPING: { en: "Housekeeping", fa: "خانه‌داری" },
  GENERAL: { en: "General", fa: "عمومی" },
};

function getTypeLabel(type: string, isFa: boolean) {
  return (
    notificationTypes[type]?.[isFa ? "fa" : "en"] || type.replaceAll("_", " ")
  );
}

function getTypeClass(type: string) {
  switch (type) {
    case "FOOD_EXPIRY":
      return "bg-orange-50 text-orange-700";
    case "LOW_STOCK":
      return "bg-amber-50 text-amber-700";
    case "MAINTENANCE":
      return "bg-red-50 text-red-700";
    case "HOUSEKEEPING":
      return "bg-purple-50 text-purple-700";
    case "GENERAL":
      return "bg-slate-100 text-slate-600";
    default:
      return "bg-blue-50 text-blue-700";
  }
}

function formatNotificationDate(value: string, language: "fa" | "en") {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return language === "fa" ? "تاریخ نامشخص" : "Unknown date";
  }

  return new Intl.DateTimeFormat(language === "fa" ? "fa-IR" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default function NotificationsPage() {
  const { showGlobalError } = useGlobalError();
  const { language, direction } = useLanguage();
  const isFa = language === "fa";

  const t = useCallback((en: string, fa: string) => (isFa ? fa : en), [isFa]);

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [nextPage, setNextPage] = useState(2);
  const [hasMore, setHasMore] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [markAllLoading, setMarkAllLoading] = useState(false);

  const [filter, setFilter] = useState<FilterType>("ALL");

  // Apply the requested notification filter when arriving from the dashboard.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedFilter = params.get("filter");

    if (
      requestedFilter === "UNREAD" ||
      requestedFilter === "READ" ||
      requestedFilter === "ALL"
    ) {
      setFilter(requestedFilter);
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    try {
      setLoading(true);

      const data = (await apiFetch("/notifications/")) as NotificationResponse;

      setNotifications(data.results ?? []);
      setTotalCount(data.count ?? data.results?.length ?? 0);
      setHasMore(Boolean(data.next));
      setNextPage(2);
    } catch (error) {
      showGlobalError(
        error instanceof Error && error.message.trim()
          ? error.message
          : t("Failed to load notifications.", "بارگذاری اعلان‌ها ناموفق بود."),
      );
    } finally {
      setLoading(false);
    }
  }, [showGlobalError, t]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  async function loadMore() {
    if (loadingMore || !hasMore) return;

    try {
      setLoadingMore(true);

      const data = (await apiFetch(
        `/notifications/?page=${nextPage}`,
      )) as NotificationResponse;

      setNotifications((previous) => {
        const existingIds = new Set(previous.map((item) => item.id));
        const newItems = (data.results ?? []).filter(
          (item) => !existingIds.has(item.id),
        );

        return [...previous, ...newItems];
      });

      setHasMore(Boolean(data.next));
      setNextPage((previous) => previous + 1);
    } catch (error) {
      showGlobalError(
        error instanceof Error && error.message.trim()
          ? error.message
          : t(
              "Failed to load more notifications.",
              "بارگذاری اعلان‌های بیشتر ناموفق بود.",
            ),
      );
    } finally {
      setLoadingMore(false);
    }
  }

  async function markAsRead(id: number) {
    if (actionLoading !== null) return;

    try {
      setActionLoading(id);

      await apiFetch(`/notifications/${id}/mark_as_read/`, {
        method: "POST",
      });

      setNotifications((previous) =>
        previous.map((notification) =>
          notification.id === id
            ? { ...notification, is_read: true }
            : notification,
        ),
      );

      window.dispatchEvent(new Event("notifications-updated"));
    } catch (error) {
      showGlobalError(
        error instanceof Error && error.message.trim()
          ? error.message
          : t(
              "Failed to mark notification as read.",
              "علامت‌گذاری اعلان به‌عنوان خوانده‌شده ناموفق بود.",
            ),
      );
    } finally {
      setActionLoading(null);
    }
  }

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.is_read).length,
    [notifications],
  );

  const readCount = useMemo(
    () => notifications.filter((item) => item.is_read).length,
    [notifications],
  );

  async function markAllAsRead() {
    if (unreadCount === 0 || markAllLoading) return;

    try {
      setMarkAllLoading(true);

      await apiFetch("/notifications/mark_all_as_read/", {
        method: "POST",
      });

      setNotifications((previous) =>
        previous.map((notification) => ({
          ...notification,
          is_read: true,
        })),
      );
      window.dispatchEvent(new Event("notifications-updated"));
    } catch (error) {
      showGlobalError(
        error instanceof Error && error.message.trim()
          ? error.message
          : t(
              "Failed to mark all notifications as read.",
              "علامت‌گذاری همه اعلان‌ها به‌عنوان خوانده‌شده ناموفق بود.",
            ),
      );
    } finally {
      setMarkAllLoading(false);
    }
  }

  const filteredNotifications = useMemo(() => {
    if (filter === "UNREAD") {
      return notifications.filter((item) => !item.is_read);
    }

    if (filter === "READ") {
      return notifications.filter((item) => item.is_read);
    }

    return notifications;
  }, [notifications, filter]);

  const filters: { value: FilterType; label: string; count: number }[] = [
    { value: "ALL", label: t("All", "همه"), count: notifications.length },
    { value: "UNREAD", label: t("Unread", "خوانده‌نشده"), count: unreadCount },
    { value: "READ", label: t("Read", "خوانده‌شده"), count: readCount },
  ];

  return (
    <main dir={direction} className="min-h-full p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="mb-1 text-sm text-slate-500">
              {t("Hotel Operations", "عملیات هتل")}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold text-slate-800">
                {t("Notifications", "اعلان‌ها")}
              </h1>

              {unreadCount > 0 && (
                <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-inset ring-blue-200">
                  {formatNumber(unreadCount, language, {
                    maximumFractionDigits: 0,
                  })}{" "}
                  {t("unread", "خوانده‌نشده")}
                </span>
              )}
            </div>

            <p className="mt-2 text-sm text-slate-500">
              {t(
                "Stay up to date with important hotel activities and alerts.",
                "از فعالیت‌ها و هشدارهای مهم هتل مطلع بمانید.",
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void markAllAsRead()}
            disabled={markAllLoading || unreadCount === 0}
            className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {markAllLoading
              ? t("Marking...", "در حال علامت‌گذاری...")
              : t("Mark All as Read", "علامت‌گذاری همه به‌عنوان خوانده‌شده")}
          </button>
        </div>

        {/* Filters */}
        <section className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-700">
                {t("Filter Notifications", "فیلتر اعلان‌ها")}
              </h2>

              <p className="mt-1 text-xs text-slate-400">
                {t(
                  "Choose which notifications to display.",
                  "اعلان‌هایی را که می‌خواهید نمایش داده شوند انتخاب کنید.",
                )}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {filters.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setFilter(item.value)}
                  aria-pressed={filter === item.value}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
                    filter === item.value
                      ? "bg-slate-900 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {item.label}

                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      filter === item.value
                        ? "bg-white/15 text-white"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {formatNumber(item.count, language, {
                      maximumFractionDigits: 0,
                    })}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Loading */}
        {loading && (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-slate-700" />

            <p className="text-sm text-slate-500">
              {t("Loading notifications...", "در حال بارگذاری اعلان‌ها...")}
            </p>
          </div>
        )}

        {/* Empty state */}
        {!loading && filteredNotifications.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl">
              🔔
            </div>

            <h2 className="text-lg font-semibold text-slate-800">
              {filter === "UNREAD"
                ? t("You're all caught up", "همه اعلان‌ها را بررسی کرده‌اید")
                : filter === "READ"
                  ? t("No read notifications", "اعلان خوانده‌شده‌ای وجود ندارد")
                  : t("No notifications yet", "هنوز اعلانی وجود ندارد")}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              {filter === "UNREAD"
                ? t(
                    "You don't have any unread notifications.",
                    "هیچ اعلان خوانده‌نشده‌ای ندارید.",
                  )
                : filter === "READ"
                  ? t(
                      "Read notifications will appear here.",
                      "اعلان‌های خوانده‌شده در اینجا نمایش داده می‌شوند.",
                    )
                  : t(
                      "Notifications about hotel operations will appear here when available.",
                      "اعلان‌های مربوط به عملیات هتل در صورت وجود در اینجا نمایش داده می‌شوند.",
                    )}
            </p>

            {filter !== "ALL" && (
              <button
                type="button"
                onClick={() => setFilter("ALL")}
                className="mt-5 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                {t("View All Notifications", "مشاهده همه اعلان‌ها")}
              </button>
            )}
          </div>
        )}

        {/* Notification list */}
        {!loading && filteredNotifications.length > 0 && (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="flex flex-col gap-1 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="font-semibold text-slate-800">
                {filter === "UNREAD"
                  ? t("Unread Notifications", "اعلان‌های خوانده‌نشده")
                  : filter === "READ"
                    ? t("Read Notifications", "اعلان‌های خوانده‌شده")
                    : t("All Notifications", "همه اعلان‌ها")}
              </h2>

              <p className="text-sm text-slate-500">
                {t("Showing", "نمایش")}{" "}
                {formatNumber(filteredNotifications.length, language, {
                  maximumFractionDigits: 0,
                })}{" "}
                {t("notifications", "اعلان")}
              </p>
            </div>

            <div className="divide-y divide-slate-100">
              {filteredNotifications.map((notification) => {
                const isActionLoading = actionLoading === notification.id;

                return (
                  <article
                    key={notification.id}
                    className={`p-5 transition hover:bg-slate-50/70 sm:p-6 ${
                      notification.is_read ? "" : "bg-blue-50/30"
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg ${
                          notification.is_read ? "bg-slate-100" : "bg-blue-100"
                        }`}
                      >
                        {notification.notification_type === "FOOD_EXPIRY"
                          ? "🥗"
                          : notification.notification_type === "LOW_STOCK"
                            ? "📦"
                            : notification.notification_type === "MAINTENANCE"
                              ? "🔧"
                              : notification.notification_type ===
                                  "HOUSEKEEPING"
                                ? "🧹"
                                : "🔔"}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3
                                className={`break-words text-base ${
                                  notification.is_read
                                    ? "font-medium text-slate-700"
                                    : "font-semibold text-slate-900"
                                }`}
                              >
                                {notification.title}
                              </h3>

                              {!notification.is_read && (
                                <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-medium text-blue-700">
                                  {t("New", "جدید")}
                                </span>
                              )}
                            </div>
                            <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">
                              {notification.message}
                            </p>
                          </div>

                          {!notification.is_read && (
                            <button
                              type="button"
                              onClick={() => void markAsRead(notification.id)}
                              disabled={
                                isActionLoading || actionLoading !== null
                              }
                              className="inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {isActionLoading
                                ? t("Saving...", "در حال ذخیره...")
                                : `✓ ${t("Mark as Read", "علامت‌گذاری به‌عنوان خوانده‌شده")}`}
                            </button>
                          )}
                        </div>

                        <div className="mt-4 flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${getTypeClass(
                              notification.notification_type,
                            )}`}
                          >
                            {getTypeLabel(notification.notification_type, isFa)}
                          </span>

                          <span className="text-slate-300">•</span>

                          <time
                            dateTime={notification.created_at}
                            className="text-xs text-slate-400"
                          >
                            {formatNotificationDate(
                              notification.created_at,
                              language,
                            )}
                          </time>

                          {notification.is_read && (
                            <>
                              <span className="text-slate-300">•</span>

                              <span className="text-xs font-medium text-emerald-600">
                                {t("Read", "خوانده‌شده")}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Pagination */}
            {hasMore && filter !== "READ" && filter !== "UNREAD" && (
              <div className="border-t border-slate-100 px-5 py-5 text-center">
                <button
                  type="button"
                  onClick={() => void loadMore()}
                  disabled={loadingMore}
                  className="inline-flex min-w-40 items-center justify-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loadingMore
                    ? t("Loading...", "در حال بارگذاری...")
                    : t("View More", "مشاهده موارد بیشتر")}
                </button>
              </div>
            )}

            {hasMore && filter !== "ALL" && (
              <div className="border-t border-slate-100 px-5 py-4 text-center">
                <p className="text-xs text-slate-500">
                  {t(
                    "More notifications may be available. Switch to All to load more.",
                    "ممکن است اعلان‌های بیشتری وجود داشته باشد. برای بارگذاری موارد بیشتر، فیلتر همه را انتخاب کنید.",
                  )}
                </p>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
