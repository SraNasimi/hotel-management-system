"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logout } from "@/auth/auth";
import { jwtDecode } from "jwt-decode";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

const groups = [
  {
    title: "Main Menu",
    collapsible: false,
    items: [
      { name: "Dashboard", href: "/dashboard" },
    ],
  },
  {
    title: "Front Office",
    collapsible: true,
    items: [
      { name: "Rooms", href: "/rooms" },
      { name: "Guests", href: "/guests" },
      { name: "Reservations", href: "/reservations" },
      { name: "Guest Requests", href: "/guest-requests" },
    ],
  },
  {
    title: "Operations",
    collapsible: true,
    items: [
      { name: "Housekeeping", href: "/housekeeping" },
      { name: "Maintenance", href: "/maintenance" },
      { name: "Assets", href: "/assets" },
      { name: "Tasks", href: "/tasks" },
    ],
  },
  {
    title: "Management",
    collapsible: true,
    items: [
      { name: "Inventory", href: "/inventory" },
      { name: "Purchasing", href: "/purchasing" },
      { name: "Expenses", href: "/expenses" },
      { name: "Employees", href: "/employees" },
    ],
  },
  {
    title: "System",
    collapsible: true,
    items: [
      { name: "Reviews", href: "/reviews" },
      { name: "Timeline", href: "/timeline" },
      { name: "Notifications", href: "/notifications" },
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

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  const [currentUser, setCurrentUser] = useState({
    username: "User",
    role: "Staff",
  });

  const [unreadCount, setUnreadCount] = useState(0);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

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
      // Ignore invalid token
    }
  }, []);

  useEffect(() => {
    async function loadUnreadCount() {
      try {
        const data: { count: number } = await apiFetch(
          "/notifications/unread_count/"
        );

        setUnreadCount(data.count);
      } catch {
        // Ignore notification badge errors
      }
    }

    loadUnreadCount();

    const interval = setInterval(loadUnreadCount, 30000);

    return () => clearInterval(interval);
  }, []);

  function handleLogout() {
    logout();
    router.push("/login");
  }

  function isActive(href: string) {
    return (
      pathname === href ||
      pathname.startsWith(`${href}/`)
    );
  }

  function toggleGroup(title: string) {
    setOpenGroups((prev) => ({
      ...prev,
      [title]: !prev[title],
    }));
  }

  return (
    <>
      <aside className="flex min-h-screen w-64 flex-col bg-slate-900 text-white">

        {/* Header */}
        <div className="border-b border-slate-800 px-5 py-6">
          <div className="flex items-center gap-3">

            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-700 text-lg font-bold">
              H
            </div>

            <div>
              <h1 className="text-[15px] font-bold">
                Hotel Management
              </h1>

              <p className="mt-1 text-xs text-slate-400">
                Management System
              </p>
            </div></div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4">

          {groups.map((group) => {
            const open =
              !group.collapsible ||
              openGroups[group.title];

            const hasActiveItem = group.items.some((item) =>
              isActive(item.href)
            );

            return (
              <div key={group.title} className="mb-3">

                {/* Group Header */}
                {group.collapsible ? (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.title)}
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

                {/* Items */}
                {open && (
                  <div className="space-y-1">

                    {group.items.map((item) => {
                      const active = isActive(item.href);

                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-all ${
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
                            {icons[item.name]}
                          </span>

                          <span className="text-sm font-medium">
                            {item.name}
                          </span>

                          {item.name === "Notifications" &&
                            unreadCount > 0 && (
                              <span className="ml-auto min-w-5 rounded-full bg-red-500 px-1.5 py-0.5 text-center text-[10px] font-bold text-white">
                                {unreadCount > 99
                                  ? "99+"
                                  : unreadCount}
                              </span>
                            )}

                          {active && item.name !== "Notifications" && (
                            <span className="ml-auto h-1.5 w-1.5 rounded-full bg-white" />
                          )}

                          {active &&
                            item.name === "Notifications" &&
                            unreadCount === 0 && (
                              <span className="ml-auto h-1.5 w-1.5 rounded-full bg-white" />
                            )}

                        </Link>
                      );
                    })}

                  </div>
                )}

              </div>
            );
          })}

        </nav>

        {/* Current User */}
        <div className="border-t border-slate-800 px-4 py-4"><button
            type="button"
            onClick={() => router.push("/profile")}
            className="mb-2 w-full rounded-xl px-3 py-3 text-left transition hover:bg-slate-800"
          >
            <div className="flex items-center justify-between">

              <div className="min-w-0">

                <div className="truncate text-sm font-medium">
                  {currentUser.username}
                </div>

                <div className="mt-1 text-xs text-slate-400">
                  {currentUser.role}
                </div>

              </div>

              <span className="text-sm text-slate-500">
                ✎
              </span>

            </div>
          </button>

          {/* Logout */}
          <button
            type="button"
            onClick={() => setShowLogoutModal(true)}
            className="w-full rounded-xl px-3 py-2.5 text-left text-sm text-slate-300 transition hover:bg-red-600 hover:text-white"
          >
            ↪️ Logout
          </button>

        </div>

      </aside>

      {/* Logout Confirmation Modal */}
      {showLogoutModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4"
          onClick={() => setShowLogoutModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >

            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-100">
              <span className="text-2xl">
                ↪️
              </span>
            </div>

            <div className="mt-5 text-center">

              <h2 className="text-xl font-bold text-slate-900">
                Log out?
              </h2>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                Are you sure you want to log out of your account?
                You will need to sign in again to access the system.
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