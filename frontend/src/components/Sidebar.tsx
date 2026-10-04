"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logout } from "@/auth/auth";
import { jwtDecode } from "jwt-decode";
import { useEffect, useState } from "react";

const menuItems = [
  { name: "Dashboard", href: "/dashboard" },
  { name: "Rooms", href: "/rooms" },
  { name: "Guests", href: "/guests" },
  { name: "Reservations", href: "/reservations" },
  { name: "Housekeeping", href: "/housekeeping" },
  { name: "Maintenance", href: "/maintenance" },
  { name: "Inventory", href: "/inventory" },
  { name: "Guest Requests", href: "/guest-requests" },
  { name: "Expenses", href: "/expenses" },
  { name: "Purchasing", href: "/purchasing" },
  { name: "Employees", href: "/employees" },
  { name: "Tasks", href: "/tasks" },
  { name: "Reviews", href: "/reviews" },
  { name: "Timeline", href: "/timeline" },
  { name: "Notifications", href: "/notifications" },
];

const icons: Record<string, string> = {
  Dashboard: "▦",
  Rooms: "▣",
  Guests: "♙",
  Reservations: "▤",
  Housekeeping: "✦",
  Maintenance: "⚙️",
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

  const [showLogoutModal, setShowLogoutModal] = useState(false);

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

  function handleLogout() {
    logout();
    router.push("/login");
  }

  return (
    <>
      <aside className="w-64 min-h-screen bg-slate-900 text-white flex flex-col">
        {/* Header */}
        <div className="px-6 py-6 border-b border-slate-700">
          <h1 className="text-xl font-bold">
            Hotel Management
          </h1>

          <p className="text-sm text-slate-400 mt-1">
            Management System
          </p>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-5 overflow-y-auto">
          <p className="px-3 mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Main Menu
          </p>

          <div className="space-y-1">
            {menuItems.map((item) => {
              const isActive =
                pathname === item.href ||
                pathname.startsWith(`${item.href}/`);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition ${
                    isActive
                      ? "bg-slate-700 text-white"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <span className="w-6 text-center text-lg">
                    {icons[item.name]}
                  </span>

                  <span className="text-sm font-medium">
                    {item.name}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Current User */}
        <div className="px-5 py-4 border-t border-slate-700">
          <button
            type="button"
            onClick={() => router.push("/profile")}
            className="w-full text-left rounded-lg px-2 py-2 -mx-2 mb-2 hover:bg-slate-800 transition"
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-medium">
                  {currentUser.username}
                </div><div className="text-xs text-slate-400 mt-1">
                  {currentUser.role}
                </div>
              </div>

              <span className="text-slate-500 text-sm">
                ✎
              </span>
            </div>
          </button>

          {/* Logout */}
          <button
            type="button"
            onClick={() => setShowLogoutModal(true)}
            className="w-full px-3 py-2 rounded-lg text-sm text-slate-300 hover:bg-red-600 hover:text-white transition text-left"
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
            className="w-full max-w-md rounded-2xl bg-white shadow-2xl p-6"
            onClick={(event) => event.stopPropagation()}
          >
            {/* Icon */}
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-100">
              <span className="text-2xl">↪️</span>
            </div>

            {/* Content */}
            <div className="mt-5 text-center">
              <h2 className="text-xl font-bold text-slate-900">
                Log out?
              </h2>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                Are you sure you want to log out of your account?
                You will need to sign in again to access the system.
              </p>
            </div>

            {/* Actions */}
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