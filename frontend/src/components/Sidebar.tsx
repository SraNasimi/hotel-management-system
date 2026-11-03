"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logout } from "@/auth/auth";
import { jwtDecode } from "jwt-decode";
import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";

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

function formatRole(role: string) {
  const labels: Record<string, string> = {
    MANAGER: "Manager",
    RECEPTION: "Reception",
    HOUSEKEEPING: "Housekeeping",
    MAINTENANCE: "Maintenance",
    INVENTORY: "Inventory",
  };

  return labels[role] ?? role;
}

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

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
  });useEffect(() => {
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
          item.roles.includes(currentUser.role)
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [currentUser.role]);

  useEffect(() => {
    async function loadUnreadCount() {
      try {
        const data: { count: number } = await apiFetch(
          "/notifications/unread_count/"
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
      handleNotificationsUpdated
    );

    const interval = setInterval(loadUnreadCount, 30000);

    return () => {
      window.removeEventListener(
        "notifications-updated",
        handleNotificationsUpdated
      );

      clearInterval(interval);
    };
  }, []);

  // خروج امن و هدایت کاربر به صفحه ورود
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

  function renderNavigation() {
    return (
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {visibleGroups.map((group) => {
          const open =
            !group.collapsible || Boolean(openGroups[group.title]);

          const hasActiveItem = group.items.some((item) =>
            isActive(item.href)
          );

          return (
            <div key={group.title} className="mb-3">
              {group.collapsible ? (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.title)}
                  aria-expanded={open}
                  className={`mb-1 flex w-full items-center justify-between rounded-lg px-3 py-2 text-[10px] font-semibold uppercase tracking-wider transition ${
                    hasActiveItem
                      ? "text-slate-200"
                      : "text-slate-500 hover:text-slate-300"
                  }`}
                >
                  <span>{group.title}</span>
                  <span
                    className={`transition-transform ${
                      open ? "rotate-180" : ""
                    }`}
                  >
                    ▾
                  </span>
                </button>
              ) : (
                <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  {group.title}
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
                        className={`group flex min-w-0 items-center gap-3 rounded-xl px-3 py-2.5 transition-all ${active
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
                          {item.name}
                        </span>

                        {item.name === "Notifications" && unreadCount > 0 ? (
                          <span className="ml-auto min-w-5 rounded-full bg-red-500 px-1.5 py-0.5 text-center text-[10px] font-bold text-white">
                            {unreadCount > 99 ? "99+" : unreadCount}
                          </span>
                        ) : active ? (
                          <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-white" />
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
          className="mb-2 w-full rounded-xl px-3 py-3 text-left transition hover:bg-slate-800"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">
                {currentUser.username}
              </div>
              <div className="mt-1 text-xs text-slate-400">
                {formatRole(currentUser.role)}
              </div>
            </div>
            <span className="text-sm text-slate-500">✎</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setShowLogoutModal(true)}
          className="w-full rounded-xl px-3 py-2.5 text-left text-sm text-slate-300 transition hover:bg-red-600 hover:text-white"
        >
          ↪️ Logout
        </button>
      </div>
    );
  }

  function renderSidebarContent() {
    return (
      <>
        <div className="border-b border-slate-800 px-5 py-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-700 text-lg font-bold">
              H
            </div>

            <div className="min-w-0">
              <h1 className="text-[15px] font-bold">Hotel Management</h1>
              <p className="mt-1 text-xs text-slate-400">
                Management System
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
      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex h-16 w-full items-center justify-between border-b border-slate-200 bg-white px-4 shadow-sm md:hidden">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 font-bold text-white">
            H
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">
              Hotel Management
            </p>
            <p className="text-[11px] text-slate-500">
              {formatRole(currentUser.role)}
            </p>
          </div>
        </div><button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileMenuOpen}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-xl text-slate-700 transition hover:bg-slate-100"
        >
          {mobileMenuOpen ? "✕" : "☰"}
        </button>
      </header>

      {/* Desktop sidebar */}
      <aside className="hidden min-h-screen w-64 shrink-0 flex-col bg-slate-900 text-white md:flex">
        {renderSidebarContent()}
      </aside>

      {/* Mobile overlay */}
      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/50 md:hidden"
        />
      )}

      {/* Mobile drawer */}
      <aside
        aria-label="Mobile navigation"
        className={`fixed inset-y-0 left-0 z-50 flex w-[min(18rem,85vw)] flex-col bg-slate-900 text-white shadow-2xl transition-transform duration-300 ease-in-out md:hidden ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-hidden={!mobileMenuOpen}
      >
        {renderSidebarContent()}
      </aside>

      {/* Logout confirmation modal */}
      {showLogoutModal && (
        <div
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
                Log out?
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Are you sure you want to log out of your account? You will
                need to sign in again to access the system.
              </p>
            </div>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setShowLogoutModal(false)}
                className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="flex-1 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700"
              >
                Log out
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}