"use client";

import { useEffect, useMemo, useState } from "react";
import { jwtDecode } from "jwt-decode";
import { apiFetch } from "@/lib/api";
import { useGlobalError } from "@/components/GlobalErrorProvider";
import { useLanguage } from "@/i18n/LanguageProvider";
import { formatNumber, toEnglishDigits } from "@/i18n/numbers";

interface Room {
  id: number;
  number: string;
  room_type: string;
  floor: number;
  capacity: number;
  status: string;
  is_active: boolean;
}

export default function RoomsPage() {
  const { showGlobalError } = useGlobalError();
  const { language, direction } = useLanguage();

  const isPersian = language === "fa";

  const t = (english: string, persian: string) =>
    isPersian ? persian : english;

  const number = (value: number) => formatNumber(value, language);

  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserRole, setCurrentUserRole] = useState("");

  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [roomTypeFilter, setRoomTypeFilter] = useState("");

  // دریافت نقش کاربر از توکن ورود
  useEffect(() => {
    const token = localStorage.getItem("access_token");

    if (!token) return;

    try {
      const decoded = jwtDecode<{ role?: string }>(token);
      setCurrentUserRole(decoded.role ?? "");
    } catch {
      setCurrentUserRole("");
    }
  }, []);

  // اعمال فیلتر وضعیت اتاق در صورت ورود از داشبورد
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedStatus = params.get("status");

    const validStatuses = [
      "AVAILABLE",
      "OCCUPIED",
      "CLEANING",
      "MAINTENANCE",
      "INACTIVE",
    ];

    if (requestedStatus && validStatuses.includes(requestedStatus)) {
      setStatusFilter(requestedStatus);
      setShowFilters(true);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadRooms() {
      try {
        const data = await apiFetch("/rooms/");

        if (isMounted) {
          setRooms(data.results ?? data);
        }
      } catch (error) {
        console.error("Failed to load rooms:", error);

        if (isMounted) {
          showGlobalError(
            error instanceof Error
              ? error.message
              : t("Failed to load rooms.", "بارگذاری اتاق‌ها ناموفق بود."),
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadRooms();

    return () => {
      isMounted = false;
    };
  }, [showGlobalError]);

  const statusStyles: Record<string, string> = {
    AVAILABLE: "bg-green-100 text-green-700",
    OCCUPIED: "bg-blue-100 text-blue-700",
    CLEANING: "bg-yellow-100 text-yellow-700",
    MAINTENANCE: "bg-red-100 text-red-700",
    INACTIVE: "bg-slate-100 text-slate-600",
  };

  const statusLabels: Record<string, string> = {
    AVAILABLE: t("Available", "آزاد"),
    OCCUPIED: t("Occupied", "اشغال‌شده"),
    CLEANING: t("Cleaning", "در حال نظافت"),
    MAINTENANCE: t("Maintenance", "در حال تعمیر"),
    INACTIVE: t("Inactive", "غیرفعال"),
  };

  const roomTypeOptions = useMemo(() => {
    return Array.from(
      new Set(rooms.map((room) => room.room_type).filter(Boolean)),
    ).sort();
  }, [rooms]);

  const roomNumberOptions = useMemo(() => {
    return Array.from(
      new Set(rooms.map((room) => room.number).filter(Boolean)),
    ).sort((a, b) => Number(a) - Number(b));
  }, [rooms]);

  const filteredRooms = useMemo(() => {
    const normalizedSearch = toEnglishDigits(search.trim()).toLowerCase();

    return rooms.filter((room) => {
      const normalizedRoomNumber = toEnglishDigits(room.number).toLowerCase();

      const matchesSearch =
        !normalizedSearch || normalizedRoomNumber.includes(normalizedSearch);

      const matchesStatus = !statusFilter
        ? true
        : statusFilter === "INACTIVE"
          ? !room.is_active
          : room.is_active && room.status === statusFilter;

      const matchesRoomType =
        !roomTypeFilter || room.room_type === roomTypeFilter;

      return matchesSearch && matchesStatus && matchesRoomType;
    });
  }, [rooms, search, statusFilter, roomTypeFilter]);

  const hasFilters = search || statusFilter || roomTypeFilter;

  function clearFilters() {
    setSearch("");
    setStatusFilter("");
    setRoomTypeFilter("");

    // حذف فیلترهای ارسال‌شده از داشبورد از آدرس صفحه
    window.history.replaceState({}, "", window.location.pathname);
  }

  return (
    <main className="p-6 lg:p-8" dir={direction}>
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-8">
          <p className="mb-1 text-sm text-slate-500">
            {t("Hotel Operations", "عملیات هتل")}
          </p>

          <h1 className="text-3xl font-bold text-slate-800">
            {t("Rooms", "اتاق‌ها")}
          </h1>

          <p className="mt-2 text-slate-500">
            {t(
              "Manage hotel rooms and monitor their current status.",
              "اتاق‌های هتل را مدیریت کنید و وضعیت فعلی آن‌ها را مشاهده کنید.",
            )}
          </p>
        </div>

        {/* Search & Filter */}
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white">
          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            className="flex w-full items-center justify-between px-5 py-4 text-start"
          >
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-slate-700">
                🔍 {t("Search & Filter", "جست‌وجو و فیلتر")}
              </span>

              {hasFilters && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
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
                {/* Room Number */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600">
                    {t("Room Number", "شماره اتاق")}
                  </label>

                  <select
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                  >
                    <option value="">{t("All rooms", "همه اتاق‌ها")}</option>

                    {roomNumberOptions.map((roomNumber) => (
                      <option key={roomNumber} value={roomNumber}>
                        {roomNumber}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Status */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600">
                    {t("Status", "وضعیت")}
                  </label>

                  <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                  >
                    <option value="">
                      {t("All Statuses", "همه وضعیت‌ها")}
                    </option>
                    <option value="AVAILABLE">{statusLabels.AVAILABLE}</option>
                    <option value="OCCUPIED">{statusLabels.OCCUPIED}</option>
                    <option value="CLEANING">{statusLabels.CLEANING}</option>
                    <option value="MAINTENANCE">
                      {statusLabels.MAINTENANCE}
                    </option>
                    <option value="INACTIVE">{statusLabels.INACTIVE}</option>
                  </select>
                </div>

                {/* Room Type */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600">
                    {t("Room Type", "نوع اتاق")}
                  </label>

                  <select
                    value={roomTypeFilter}
                    onChange={(event) => setRoomTypeFilter(event.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                  >
                    <option value="">
                      {t("All Room Types", "همه انواع اتاق")}
                    </option>

                    {roomTypeOptions.map((roomType) => (
                      <option key={roomType} value={roomType}>
                        {roomType}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {hasFilters && (
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                  >
                    {t("Clear Filters", "پاک کردن فیلترها")}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Loading */}
        {loading && (
          <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center text-slate-500">
            {t("Loading rooms...", "در حال بارگذاری اتاق‌ها...")}
          </div>
        )}

        {/* Empty */}
        {!loading && rooms.length === 0 && (
          <div className="rounded-2xl border border-slate-100 bg-white p-10 text-center">
            <div className="mb-3 text-4xl">🛏</div>

            <h2 className="text-lg font-semibold text-slate-800">
              {t("No rooms found", "اتاقی پیدا نشد")}
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              {t(
                "There are no rooms registered in the system yet.",
                "هنوز هیچ اتاقی در سیستم ثبت نشده است.",
              )}
            </p>
          </div>
        )}

        {/* No Filter Results */}
        {!loading && rooms.length > 0 && filteredRooms.length === 0 && (
          <div className="rounded-2xl border border-slate-100 bg-white p-10 text-center">
            <div className="mb-3 text-4xl">🔍</div>

            <h2 className="text-lg font-semibold text-slate-800">
              {t(
                "No rooms match your filters",
                "هیچ اتاقی با فیلترهای انتخاب‌شده مطابقت ندارد",
              )}
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              {t(
                "Try changing or clearing the selected filters.",
                "فیلترهای انتخاب‌شده را تغییر دهید یا پاک کنید.",
              )}
            </p>
          </div>
        )}

        {/* Rooms */}
        {!loading && filteredRooms.length > 0 && (
          <>
            <div className="mb-4 text-sm text-slate-500">
              {t("Showing", "نمایش")}{" "}
              <span className="font-medium text-slate-700">
                {number(filteredRooms.length)}
              </span>{" "}
              {t("rooms", "اتاق")}
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredRooms.map((room) => (
                <div
                  key={room.id}
                  className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm text-slate-400">
                        {t("Room", "اتاق")}
                      </p>

                      <h2 className="mt-1 text-2xl font-bold text-slate-800">
                        {room.number}
                      </h2>
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
                        room.is_active
                          ? statusStyles[room.status] ||
                            "bg-slate-100 text-slate-600"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {room.is_active
                        ? statusLabels[room.status] || room.status
                        : statusLabels.INACTIVE}
                    </span>
                  </div>

                  <div className="mt-6 grid grid-cols-3 gap-4 border-t border-slate-100 pt-5">
                    <div>
                      <p className="text-xs text-slate-400">
                        {t("Type", "نوع")}
                      </p>

                      <p className="mt-1 text-sm font-medium text-slate-700">
                        {room.room_type}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-400">
                        {t("Floor", "طبقه")}
                      </p>

                      <p className="mt-1 text-sm font-medium text-slate-700">
                        {number(room.floor)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-400">
                        {t("Capacity", "ظرفیت")}
                      </p>

                      <p className="mt-1 text-sm font-medium text-slate-700">
                        {number(room.capacity)}
                      </p>
                    </div>
                  </div>

                  {/* View Details */}
                  {(currentUserRole === "MANAGER" ||
                    currentUserRole === "RECEPTION") && (
                    <div className="mt-5 border-t border-slate-100 pt-4">
                      <a
                        href={`/rooms/${room.id}`}
                        className="block w-full rounded-xl bg-slate-900 px-4 py-2.5 text-center text-sm font-medium text-white transition hover:bg-slate-800"
                      >
                        {t("View Details", "مشاهده جزئیات")}
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
