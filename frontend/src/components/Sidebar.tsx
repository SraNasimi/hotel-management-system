"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logout } from "@/auth/auth";
import { jwtDecode } from "jwt-decode";
import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/i18n/LanguageProvider";

type Role =
  | "MANAGER"
  | "RECEPTION"
  | "HOUSEKEEPING"
  | "MAINTENANCE"
  | "INVENTORY"
  | string;

type MenuItem = {
  name: string;
  href: string;
  roles: Role[];
};

type MenuGroup = {
  title: string;
  collapsible: boolean;
  items: MenuItem[];
};

const ALL_ROLES: Role[] = [
  "MANAGER",
  "RECEPTION",
  "HOUSEKEEPING",
  "MAINTENANCE",
  "INVENTORY",
];

const MANAGER_ONLY: Role[] = ["MANAGER"];
const FRONT_OFFICE_ROLES: Role[] = ["MANAGER", "RECEPTION"];
const HOUSEKEEPING_ROLES: Role[] = ["MANAGER", "HOUSEKEEPING"];
const MAINTENANCE_ROLES: Role[] = ["MANAGER", "MAINTENANCE"];
const INVENTORY_ROLES: Role[] = ["MANAGER", "INVENTORY"];

const groups: MenuGroup[] = [
  {
    title: "Main Menu",
    collapsible: false,
    items: [{ name: "Dashboard", href: "/dashboard", roles: ALL_ROLES }],
  },
  {
    title: "Front Office",
    collapsible: true,
    items: [
      {
        name: "Rooms",
        href: "/rooms",
        roles: [
          ...FRONT_OFFICE_ROLES,
          "HOUSEKEEPING",
          "MAINTENANCE",
          "INVENTORY",
        ],
      },
      { name: "Guests", href: "/guests", roles: FRONT_OFFICE_ROLES },
      {
        name: "Reservations",
        href: "/reservations",
        roles: FRONT_OFFICE_ROLES,
      },
      {
        name: "Guest Requests",
        href: "/guest-requests",
        roles: [...FRONT_OFFICE_ROLES, "HOUSEKEEPING", "MAINTENANCE"],
      },
    ],
  },
  {
    title: "Operations",
    collapsible: true,
    items: [
      {
        name: "Housekeeping",
        href: "/housekeeping",
        roles: HOUSEKEEPING_ROLES,
      },
      {
        name: "Maintenance",
        href: "/maintenance",
        roles: MAINTENANCE_ROLES,
      },
      {
        name: "Assets",
        href: "/assets",
        roles: [...MANAGER_ONLY, "MAINTENANCE"],
      },
      { name: "Tasks", href: "/tasks", roles: ["MANAGER", "RECEPTION"] },
    ],
  },
  {
    title: "Management",
    collapsible: true,
    items: [
      { name: "Inventory", href: "/inventory", roles: INVENTORY_ROLES },
      { name: "Purchasing", href: "/purchasing", roles: INVENTORY_ROLES },
      { name: "Expenses", href: "/expenses", roles: MANAGER_ONLY },
      { name: "Employees", href: "/employees", roles: MANAGER_ONLY },
    ],
  },
  {
    title: "System",
    collapsible: true,
    items: [
      { name: "Reviews", href: "/reviews", roles: FRONT_OFFICE_ROLES },
      { name: "Timeline", href: "/timeline", roles: MANAGER_ONLY },
      {
        name: "Notifications",
        href: "/notifications",
        roles: ALL_ROLES,
      },
    ],
  },
];

const icons: Record<string, string> = {
  Dashboard: "▦",
  Rooms: "▣",
  Guests: "♙",
  Reservations: "▤",
  Housekeeping: "✦",
  Maintenance: "⚙️",
  Assets: "🔧",
  Inventory: "▥",
  "Guest Requests": "✉️",
  Expenses: "◈",
  Purchasing: "🛒",
  Employees: "♟",
  Tasks: "✓",
  Reviews: "★",
  Timeline: "◷",
  Notifications: "🔔",
};

const persianLabels: Record<string, string> = {
  "Main Menu": "منوی اصلی",
  "Front Office": "بخش پذیرش",
  Operations: "عملیات",
  Management: "مدیریت",
  System: "سیستم",

  Dashboard: "داشبورد",
  Rooms: "اتاق‌ها",
  Guests: "مهمانان",
  Reservations: "رزروها",
  "Guest Requests": "درخواست‌های مهمانان",
  Housekeeping: "خانه‌داری",
  Maintenance: "تعمیر و نگهداری",
  Assets: "دارایی‌ها",
  Tasks: "وظایف",
  Inventory: "انبارداری",
  Purchasing: "خرید",
  Expenses: "هزینه‌ها",
  Employees: "کارکنان",
  Reviews: "نظرات",
  Timeline: "خط زمانی",
  Notifications: "اعلان‌ها",

  Manager: "مدیر",
  Reception: "پذیرش",
  Staff: "کارمند",

  Logout: "خروج",
  "Change language": "تغییر زبان",
  "Hotel Management": "مدیریت هتل",
  "Management System": "سیستم مدیریت",
  "Log out?": "خروج از حساب؟",
  Cancel: "انصراف",
};

function translate(value: string, language: "fa" | "en") {
  if (language === "en") return value;
  return persianLabels[value] ?? value;
}

function formatNumber(value: number, language: "fa" | "en") {
  return new Intl.NumberFormat(language === "fa" ? "fa-IR" : "en-US").format(
    value,
  );
}

function formatRole(role: string, language: "fa" | "en") {
  const labels: Record<string, string> = {
    MANAGER: "Manager",
    RECEPTION: "Reception",
    HOUSEKEEPING: "Housekeeping",
    MAINTENANCE: "Maintenance",
    INVENTORY: "Inventory",
  };

  return translate(labels[role] ?? role, language);
}

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  const { language, direction, toggleLanguage } = useLanguage();
  const isPersian = language === "fa";

  const [currentUser, setCurrentUser] = useState({
    username: "User",
    role: "Staff",
  });

  const [unreadCount, setUnreadCount] = useState(0);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    "Front Office": true,
    Operations: false,
    Management: false,
    System: false,
  });

  useEffect(() => {
    const token = localStorage.getItem("access_token");

    if (!token) return;

    try {
      const decoded = jwtDecode<{
        username?: string;
        role?: string;
      }>(token);

      setCurrentUser({
        username: decoded.username ?? "User",
        role: decoded.role ?? "Staff",
      });
    } catch {
      setCurrentUser({
        username: "User",
        role: "Staff",
      });
    }
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    }

    window.addEventListener("keydown", handleEscape);

    return () => window.removeEventListener("keydown", handleEscape);
  }, [mobileMenuOpen]);

  const visibleGroups = useMemo(() => {
    return groups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) =>
          item.roles.includes(currentUser.role),
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [currentUser.role]);

  useEffect(() => {
    async function loadUnreadCount() {
      try {
        const data: { count: number } = await apiFetch(
          "/notifications/unread_count/",
        );

        setUnreadCount(data.count);
      } catch {
        // Ignore notification badge errors.
      }
    }

    const handleNotificationsUpdated = () => {
      void loadUnreadCount();
    };

    void loadUnreadCount();

    window.addEventListener(
      "notifications-updated",
      handleNotificationsUpdated,
    );

    const interval = setInterval(loadUnreadCount, 30000);

    return () => {
      window.removeEventListener(
        "notifications-updated",
        handleNotificationsUpdated,
      );

      clearInterval(interval);
    };
  }, []);

  async function handleLogout() {
    setShowLogoutModal(false);

    try {
      await logout();
    } finally {
      router.replace("/login");
    }
  }

  function isActive(href: string) {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function toggleGroup(title: string) {
    setOpenGroups((prev) => ({
      ...prev,
      [title]: !prev[title],
    }));
  }

  function renderLanguageButton() {
    return (
      <div className="px-5 pt-4 pb-2">
        <button
          type="button"
          onClick={toggleLanguage}
          aria-label={
            isPersian ? "تغییر زبان به انگلیسی" : "Switch language to Persian"
          }
          className="group flex w-full items-center justify-between rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-3 text-start shadow-sm transition-all duration-200 hover:border-slate-500 hover:bg-slate-700 hover:shadow-md active:scale-[0.98]"
        >
          <span className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-700 text-lg transition-colors group-hover:bg-slate-600">
              🌐
            </span>

            <span className="text-sm font-medium text-slate-300 transition-colors group-hover:text-white">
              {isPersian ? "تغییر زبان" : "Change language"}
            </span>
          </span>

          <span className="rounded-lg border border-slate-600 bg-slate-700 px-3 py-1.5 text-xs font-bold text-white transition-colors group-hover:border-slate-500 group-hover:bg-slate-600">
            {isPersian ? "English" : "فارسی"}
          </span>
        </button>
      </div>
    );
  }

  function renderNavigation() {
    return (
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {visibleGroups.map((group) => {
          const open = !group.collapsible || Boolean(openGroups[group.title]);

          const hasActiveItem = group.items.some((item) => isActive(item.href));

          return (
            <div key={group.title} className="mb-3">
              {group.collapsible ? (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.title)}
                  aria-expanded={open}
                  className={`mb-1 flex w-full items-center justify-between rounded-lg px-3 py-2 text-[10px] font-semibold tracking-wider transition ${
                    hasActiveItem
                      ? "text-slate-200"
                      : "text-slate-500 hover:text-slate-300"
                  }`}
                >
                  <span>{translate(group.title, language)}</span>
                  <span
                    className={`transition-transform ${
                      open ? "rotate-180" : ""
                    }`}
                  >
                    ▾
                  </span>
                </button>
              ) : (
                <p className="mb-2 px-3 text-[10px] font-semibold tracking-wider text-slate-500">
                  {translate(group.title, language)}
                </p>
              )}

              {open && (
                <div className="space-y-1">
                  {group.items.map((item) => {
                    const active = isActive(item.href);

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`group flex min-w-0 items-center gap-3 rounded-xl px-3 py-2.5 transition-all ${
                          active
                            ? "bg-slate-700 text-white shadow-sm"
                            : "text-slate-300 hover:bg-slate-800 hover:text-white"
                        }`}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-base ${
                            active
                              ? "bg-slate-600"
                              : "bg-slate-800 group-hover:bg-slate-700"
                          }`}
                        >
                          {icons[item.name] ?? "•"}
                        </span>

                        <span className="min-w-0 flex-1 text-sm font-medium">
                          {translate(item.name, language)}
                        </span>

                        {item.name === "Notifications" && unreadCount > 0 ? (
                          <span className="ms-auto min-w-5 rounded-full bg-red-500 px-1.5 py-0.5 text-center text-[10px] font-bold text-white">
                            {unreadCount > 99
                              ? isPersian
                                ? "۹۹+"
                                : "99+"
                              : formatNumber(unreadCount, language)}
                          </span>
                        ) : active ? (
                          <span className="ms-auto h-1.5 w-1.5 shrink-0 rounded-full bg-white" />
                        ) : null}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    );
  }

  function renderUserFooter() {
    return (
      <div className="border-t border-slate-800 px-4 py-4">
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            router.push("/profile");
          }}
          className="mb-2 w-full rounded-xl px-3 py-3 text-start transition hover:bg-slate-800"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">
                {currentUser.username}
              </div>
              <div className="mt-1 text-xs text-slate-400">
                {formatRole(currentUser.role, language)}
              </div>
            </div>
            <span className="text-sm text-slate-500">✎</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setShowLogoutModal(true)}
          className="w-full rounded-xl px-3 py-2.5 text-start text-sm text-slate-300 transition hover:bg-red-600 hover:text-white"
        >
          ↪️ {isPersian ? "خروج از حساب" : "Logout"}
        </button>
      </div>
    );
  }

  function renderSidebarContent() {
    return (
      <>
        {renderLanguageButton()}

        <div className="border-b border-slate-800 px-5 py-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-700 text-lg font-bold">
              H
            </div>

            <div className="min-w-0">
              <h1 className="text-[15px] font-bold">
                {isPersian ? "مدیریت هتل" : "Hotel Management"}
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                {isPersian ? "سیستم مدیریت هتل" : "Management System"}
              </p>
            </div>
          </div>
        </div>

        {renderNavigation()}
        {renderUserFooter()}
      </>
    );
  }

  return (
    <>
      <header
        dir={direction}
        className="sticky top-0 z-40 flex h-16 w-full items-center justify-between border-b border-slate-200 bg-white px-4 shadow-sm md:hidden"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 font-bold text-white">
            H
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">
              {isPersian ? "مدیریت هتل" : "Hotel Management"}
            </p>
            <p className="text-[11px] text-slate-500">
              {formatRole(currentUser.role, language)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label={
            mobileMenuOpen
              ? isPersian
                ? "بستن منو"
                : "Close navigation menu"
              : isPersian
                ? "باز کردن منو"
                : "Open navigation menu"
          }
          aria-expanded={mobileMenuOpen}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-xl text-slate-700 transition hover:bg-slate-100"
        >
          {mobileMenuOpen ? "✕" : "☰"}
        </button>
      </header>

      <aside
        dir={direction}
        className="hidden min-h-screen w-64 shrink-0 flex-col bg-slate-900 text-white md:flex"
      >
        {renderSidebarContent()}
      </aside>

      {mobileMenuOpen && (
        <button
          type="button"
          aria-label={isPersian ? "بستن منو" : "Close navigation menu"}
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/50 md:hidden"
        />
      )}

      <aside
        dir={direction}
        aria-label={isPersian ? "منوی موبایل" : "Mobile navigation"}
        className={`fixed inset-y-0 start-0 z-50 flex w-[min(18rem,85vw)] flex-col bg-slate-900 text-white shadow-2xl transition-transform duration-300 ease-in-out md:hidden ${
          mobileMenuOpen
            ? "translate-x-0"
            : isPersian
              ? "translate-x-full"
              : "-translate-x-full"
        }`}
        aria-hidden={!mobileMenuOpen}
      >
        {renderSidebarContent()}
      </aside>

      {showLogoutModal && (
        <div
          dir={direction}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 px-4"
          onClick={() => setShowLogoutModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-100">
              <span className="text-2xl">↪️</span>
            </div>

            <div className="mt-5 text-center">
              <h2
                id="logout-title"
                className="text-xl font-bold text-slate-900"
              >
                {isPersian ? "خروج از حساب؟" : "Log out?"}
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                {isPersian
                  ? "آیا مطمئن هستید که می‌خواهید از حساب خود خارج شوید؟ برای دسترسی دوباره به سیستم باید وارد شوید."
                  : "Are you sure you want to log out of your account? You will need to sign in again to access the system."}
              </p>
            </div>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setShowLogoutModal(false)}
                className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
              >
                {isPersian ? "انصراف" : "Cancel"}
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="flex-1 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700"
              >
                {isPersian ? "خروج" : "Log out"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
