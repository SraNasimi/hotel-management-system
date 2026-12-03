"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useGlobalError } from "@/components/GlobalErrorProvider";
import { useLanguage } from "@/i18n/LanguageProvider";
import { formatNumber } from "@/i18n/numbers";

interface TimelineEvent {
  id: number;
  title: string;
  description: string;
  event_type: string;
  room_number: string | number | null;
  actor: number | null;
  actor_name: string | null;
  created_at: string;
}

interface TimelineResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: TimelineEvent[];
}

function formatDateTime(value: string, language: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return language === "fa" ? "تاریخ نامشخص" : "Date unavailable";
  }

  return date.toLocaleString(language === "fa" ? "fa-IR" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getEventStyle(eventType: string) {
  const type = eventType.toUpperCase();

  if (type.includes("RESERVATION") || type.includes("BOOKING")) {
    return {
      icon: "▣",
      iconStyle: "bg-blue-50 text-blue-700 ring-blue-100",
      badgeStyle: "bg-blue-50 text-blue-700",
    };
  }

  if (type.includes("MAINTENANCE")) {
    return {
      icon: "⚙",
      iconStyle: "bg-orange-50 text-orange-700 ring-orange-100",
      badgeStyle: "bg-orange-50 text-orange-700",
    };
  }

  if (type.includes("HOUSEKEEPING") || type.includes("CLEAN")) {
    return {
      icon: "✓",
      iconStyle: "bg-green-50 text-green-700 ring-green-100",
      badgeStyle: "bg-green-50 text-green-700",
    };
  }

  if (type.includes("GUEST") || type.includes("REVIEW")) {
    return {
      icon: "♙",
      iconStyle: "bg-purple-50 text-purple-700 ring-purple-100",
      badgeStyle: "bg-purple-50 text-purple-700",
    };
  }

  if (type.includes("INVENTORY") || type.includes("PURCHASE")) {
    return {
      icon: "▤",
      iconStyle: "bg-amber-50 text-amber-700 ring-amber-100",
      badgeStyle: "bg-amber-50 text-amber-700",
    };
  }

  if (type.includes("TASK")) {
    return {
      icon: "☑",
      iconStyle: "bg-indigo-50 text-indigo-700 ring-indigo-100",
      badgeStyle: "bg-indigo-50 text-indigo-700",
    };
  }

  return {
    icon: "◷",
    iconStyle: "bg-slate-100 text-slate-600 ring-slate-200",
    badgeStyle: "bg-slate-100 text-slate-600",
  };
}

function formatEventType(eventType: string, isFa: boolean) {
  const type = eventType.toUpperCase();

  if (!isFa) {
    return eventType
      .replaceAll("_", " ")
      .toLowerCase()
      .replace(/\b\w/g, (character) => character.toUpperCase());
  }

  const translations: Record<string, string> = {
    RESERVATION: "رزرو",
    BOOKING: "رزرو",
    RESERVATION_CREATED: "ایجاد رزرو",
    RESERVATION_UPDATED: "ویرایش رزرو",
    RESERVATION_CANCELLED: "لغو رزرو",
    CHECK_IN: "پذیرش مهمان",
    CHECK_OUT: "تسویه و خروج مهمان",
    GUEST: "مهمان",
    GUEST_CREATED: "ثبت مهمان",
    GUEST_UPDATED: "ویرایش اطلاعات مهمان",
    REVIEW: "بازخورد",
    REVIEW_CREATED: "ثبت بازخورد",
    MAINTENANCE: "تعمیر و نگهداری",
    MAINTENANCE_CREATED: "ثبت درخواست تعمیرات",
    MAINTENANCE_UPDATED: "به‌روزرسانی تعمیرات",
    HOUSEKEEPING: "خانه‌داری",
    CLEANING: "نظافت",
    INVENTORY: "انبارداری",
    PURCHASE: "خرید",
    PURCHASE_CREATED: "ثبت درخواست خرید",
    PURCHASE_UPDATED: "به‌روزرسانی درخواست خرید",
    TASK: "وظیفه",
    TASK_CREATED: "ایجاد وظیفه",
    TASK_UPDATED: "ویرایش وظیفه",
    TASK_COMPLETED: "تکمیل وظیفه",
  };

  if (translations[type]) return translations[type];

  return eventType
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export default function TimelinePage() {
  const { showGlobalError } = useGlobalError();
  const { language, direction } = useLanguage();
  const isFa = language === "fa";

  const t = (en: string, fa: string) => (isFa ? fa : en);
  const number = (value: number) =>
    formatNumber(value, language, { maximumFractionDigits: 0 });

  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [nextPage, setNextPage] = useState(2);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const loadTimeline = useCallback(async () => {
    try {
      setLoading(true);

      const data: TimelineResponse = await apiFetch("/timeline/");

      setEvents(data.results ?? []);
      setHasMore(Boolean(data.next));
      setNextPage(2);
    } catch (error) {
      showGlobalError(
        error instanceof Error && error.message.trim()
          ? error.message
          : t("Failed to load timeline.", "بارگذاری رویدادها ناموفق بود."),
      );
    } finally {
      setLoading(false);
    }
  }, [showGlobalError, language]);

  useEffect(() => {
    void loadTimeline();
  }, [loadTimeline]);

  const loadMore = async () => {
    if (loadingMore || !hasMore) return;

    try {
      setLoadingMore(true);

      const data: TimelineResponse = await apiFetch(
        `/timeline/?page=${nextPage}`,
      );

      setEvents((previous) => [...previous, ...(data.results ?? [])]);
      setHasMore(Boolean(data.next));
      setNextPage((previous) => previous + 1);
    } catch (error) {
      showGlobalError(
        error instanceof Error && error.message.trim()
          ? error.message
          : t(
              "Failed to load more timeline events.",
              "بارگذاری رویدادهای بیشتر ناموفق بود.",
            ),
      );
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <main dir={direction} className="p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <div className="mb-8">
          <p className="mb-1 text-sm text-slate-500">
            {t("Hotel Operations", "عملیات هتل")}
          </p>

          <h1 className="text-2xl font-bold text-slate-800 sm:text-3xl">
            {t("Timeline", "تاریخچه فعالیت‌ها")}
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
            {t(
              "Track recent activities and operational events across the hotel.",
              "فعالیت‌ها و رویدادهای اخیر بخش‌های مختلف هتل را دنبال کنید.",
            )}
          </p>
        </div>

        {/* Loading */}
        {loading && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
            <div className="mb-4 h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-slate-700" />

            <p className="text-sm text-slate-500">
              {t("Loading timeline...", "در حال بارگذاری رویدادها...")}
            </p>
          </div>
        )}

        {/* Empty */}
        {!loading && events.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-2xl text-slate-500">
              ◷
            </div>

            <h2 className="mt-4 text-lg font-semibold text-slate-800">
              {t("No activity yet", "هنوز فعالیتی ثبت نشده است")}
            </h2>

            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
              {t(
                "Hotel activities will appear here as they happen.",
                "فعالیت‌های هتل پس از ثبت، در این بخش نمایش داده می‌شوند.",
              )}
            </p>

            <button
              type="button"
              onClick={() => void loadTimeline()}
              className="mt-5 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              {t("Retry", "تلاش مجدد")}
            </button>
          </div>
        )}

        {/* Timeline */}
        {!loading && events.length > 0 && (
          <>
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-col gap-1 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="font-semibold text-slate-800">
                  {t("Recent Activity", "فعالیت‌های اخیر")}
                </h2>

                <p className="text-sm text-slate-500">
                  {t(
                    `${number(events.length)} event${events.length !== 1 ? "s" : ""} loaded`,
                    `${number(events.length)} رویداد بارگذاری شده`,
                  )}
                </p>
              </div>

              <div className="divide-y divide-slate-100">
                {events.map((event) => {
                  const style = getEventStyle(event.event_type);

                  return (
                    <article
                      key={event.id}
                      className="flex gap-3 p-4 transition hover:bg-slate-50/70 sm:gap-4 sm:p-5"
                    >
                      {/* Event Icon */}
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg ring-1 sm:h-11 sm:w-11 ${style.iconStyle}`}
                        aria-hidden="true"
                      >
                        {style.icon}
                      </div>

                      {/* Event Content */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                          <h3 className="break-words font-semibold leading-6 text-slate-800">
                            {event.title}
                          </h3>

                          <time
                            dateTime={event.created_at}
                            className="shrink-0 text-xs leading-5 text-slate-400 sm:text-right"
                          >
                            {formatDateTime(event.created_at, language)}
                          </time>
                        </div>

                        {event.description && (
                          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">
                            {event.description}
                          </p>
                        )}

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${style.badgeStyle}`}
                          >
                            {formatEventType(event.event_type, isFa)}
                          </span>

                          {event.room_number !== null &&
                            event.room_number !== "" && (
                              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                                {t("Room", "اتاق")}{" "}
                                {number(Number(event.room_number)) === "NaN"
                                  ? event.room_number
                                  : number(Number(event.room_number))}
                              </span>
                            )}

                          {event.actor_name && (
                            <span className="max-w-full break-words rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">
                              {t("By", "توسط")} {event.actor_name}
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* View More */}
            {hasMore && (
              <div className="mt-6 flex justify-center">
                <button
                  type="button"
                  onClick={() => void loadMore()}
                  disabled={loadingMore}
                  className="inline-flex min-w-36 items-center justify-center gap-2 rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loadingMore && (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  )}

                  {loadingMore
                    ? t("Loading...", "در حال بارگذاری...")
                    : t("View More", "مشاهده موارد بیشتر")}
                </button>
              </div>
            )}

            {!hasMore && (
              <p className="mt-5 text-center text-xs text-slate-400">
                {t(
                  "You've reached the end of the timeline.",
                  "به انتهای تاریخچه فعالیت‌ها رسیده‌اید.",
                )}
              </p>
            )}
          </>
        )}
      </div>
    </main>
  );
}
