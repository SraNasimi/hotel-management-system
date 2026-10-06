"use client";

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";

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

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [nextPage, setNextPage] = useState(2);
  const [hasMore, setHasMore] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [markAllLoading, setMarkAllLoading] = useState(false);

  const [error, setError] = useState("");
  const [filter, setFilter] = useState<FilterType>("ALL");

  async function loadNotifications() {
    try {
      setLoading(true);
      setError("");

      const data: NotificationResponse = await apiFetch(
        "/notifications/"
      );

      setNotifications(data.results);
      setHasMore(Boolean(data.next));
      setNextPage(2);
    } catch (error) {
      console.error(error);
      setError("Failed to load notifications.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadNotifications();
  }, []);

  async function loadMore() {
    if (loadingMore || !hasMore) return;

    try {
      setLoadingMore(true);

      const data: NotificationResponse = await apiFetch(
        `/notifications/?page=${nextPage}`
      );

      setNotifications((previous) => [
        ...previous,
        ...data.results,
      ]);

      setHasMore(Boolean(data.next));
      setNextPage((previous) => previous + 1);
    } catch (error) {
      console.error(error);
      setError("Failed to load more notifications.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function markAsRead(id: number) {
    try {
      setActionLoading(id);
      setError("");

      await apiFetch(
        `/notifications/${id}/mark_as_read/`,
        {
          method: "POST",
        }
      );

      setNotifications((previous) =>
        previous.map((notification) =>
          notification.id === id
            ? {
                ...notification,
                is_read: true,
              }
            : notification
        )
      );
    } catch (error) {
      console.error(error);
      setError("Failed to mark notification as read.");
    } finally {
      setActionLoading(null);
    }
  }

  async function markAllAsRead() {
    if (unreadCount === 0) return;

    try {
      setMarkAllLoading(true);
      setError("");

      await apiFetch(
        "/notifications/mark_all_as_read/",
        {
          method: "POST",
        }
      );

      setNotifications((previous) =>
        previous.map((notification) => ({
          ...notification,
          is_read: true,
        }))
      );
    } catch (error) {
      console.error(error);
      setError("Failed to mark all notifications as read.");
    } finally {
      setMarkAllLoading(false);
    }
  }

  const unreadCount = useMemo(
    () =>
      notifications.filter(
        (notification) => !notification.is_read
      ).length,
    [notifications]
  );

  const filteredNotifications = useMemo(() => {
    if (filter === "UNREAD") {
      return notifications.filter(
        (notification) => !notification.is_read
      );
    }

    if (filter === "READ") {
      return notifications.filter(
        (notification) => notification.is_read
      );
    }

    return notifications;
  }, [notifications, filter]);

  function getNotificationTypeLabel(type: string) {
    switch (type) {
      case "FOOD_EXPIRY":
        return "Food Expiry";

      case "LOW_STOCK":
        return "Low Stock";

      case "MAINTENANCE":
        return "Maintenance";

      case "HOUSEKEEPING":
        return "Housekeeping";case "GENERAL":
        return "General";

      default:
        return type;
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold text-slate-900">
              Notifications
            </h1>

            {unreadCount > 0 && (
              <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-700">
                {unreadCount} unread
              </span>
            )}
          </div>

          <p className="mt-1 text-sm text-slate-500">
            View your hotel notifications and mark them as read.
          </p>
        </div>

        <button
          type="button"
          onClick={markAllAsRead}
          disabled={
            markAllLoading || unreadCount === 0
          }
          className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {markAllLoading
            ? "Marking..."
            : "Mark All as Read"}
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {[
          { value: "ALL", label: "All" },
          { value: "UNREAD", label: "Unread" },
          { value: "READ", label: "Read" },
        ].map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() =>
              setFilter(item.value as FilterType)
            }
            className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
              filter === item.value
                ? "bg-slate-900 text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-slate-500">
            Loading notifications...
          </p>
        </div>
      )}

      {/* Empty */}
      {!loading &&
        !error &&
        filteredNotifications.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
              🔔
            </div>

            <h2 className="font-semibold text-slate-900">
              No notifications
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {filter === "UNREAD"
                ? "You have no unread notifications."
                : filter === "READ"
                  ? "You have no read notifications."
                  : "You don't have any notifications yet."}
            </p>
          </div>
        )}

      {/* Notification List */}
      {!loading &&
        filteredNotifications.length > 0 && (
          <>
            <div className="space-y-3">
              {filteredNotifications.map(
                (notification) => {
                  const isLoading =
                    actionLoading === notification.id;

                  return (
                    <div
                      key={notification.id}
                      className={`rounded-2xl border bg-white p-5 transition ${
                        notification.is_read
                          ? "border-slate-200": "border-blue-200 bg-blue-50/30"
                      }`}
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-semibold text-slate-900">
                              {notification.title}
                            </h2>

                            {!notification.is_read && (
                              <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-medium text-blue-700">
                                New
                              </span>
                            )}
                          </div>

                          <p className="mt-2 text-sm leading-6 text-slate-600">
                            {notification.message}
                          </p>

                          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-500">
                              {getNotificationTypeLabel(
                                notification.notification_type
                              )}
                            </span>

                            <span>•</span>

                            <span>
                              {new Date(
                                notification.created_at
                              ).toLocaleString()}
                            </span>
                          </div>
                        </div>

                        {!notification.is_read && (
                          <div className="flex shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                markAsRead(
                                  notification.id
                                )
                              }
                              disabled={isLoading}
                              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {isLoading
                                ? "Saving..."
                                : "Mark as Read"}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }
              )}
            </div>

            {/* View More */}
            {hasMore && (
              <div className="flex justify-center pt-3">
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loadingMore
                    ? "Loading..."
                    : "View more"}
                </button>
              </div>
            )}
          </>
        )}
    </div>
  );
}