"use client";

import Link from "next/link";
import type { DashboardData } from "@/lib/dashboard";

type RoleDashboardProps = {
  dashboard: DashboardData;
};

const cardClass =
  "rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition hover:shadow-md";

function StatCard({
  title,
  value,
  description,
}: {
  title: string;
  value: number | string;
  description?: string;
}) {
  return (
    <div className={cardClass}>
      <p className="text-sm text-gray-500">{title}</p>

      <p className="mt-3 text-3xl font-bold text-gray-900">
        {value}
      </p>

      {description && (
        <p className="mt-2 text-sm text-gray-500">
          {description}
        </p>
      )}
    </div>
  );
}

function PageHeader({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="mb-8">
      <h1 className="text-2xl font-bold text-gray-900">
        {title}
      </h1>

      <p className="mt-2 text-sm text-gray-500">
        {description}
      </p>
    </div>
  );
}

function ActionCard({
  title,
  description,
  href,
}: {
  title: string;
  description: string;
  href: string;
}) {
  return (
    <Link href={href} className={`${cardClass} block`}>
      <h3 className="font-semibold text-gray-900">
        {title}
      </h3>

      <p className="mt-2 text-sm text-gray-500">
        {description}
      </p>

      <span className="mt-4 inline-block text-sm font-medium text-blue-600">
        View details →
      </span>
    </Link>
  );
}

function NotificationsCard({
  unreadNotifications,
}: {
  unreadNotifications: number;
}) {
  return (
    <section className={cardClass}>
      <h2 className="font-semibold text-gray-900">
        Notifications
      </h2>

      <p className="mt-2 text-sm text-gray-600">
        You have {unreadNotifications} unread notification(s).
      </p>

      <Link
        href="/notifications"
        className="mt-3 inline-block text-sm font-medium text-blue-600"
      >
        View notifications →
      </Link>
    </section>
  );
}

export default function RoleDashboard({
  dashboard,
}: RoleDashboardProps) {
  const role = dashboard.role;

  const unreadNotifications =
    dashboard.needs_attention?.unread_notifications ?? 0;

  // Reception Dashboard
  if (role === "RECEPTION") {
    const today = dashboard.hotel_status?.today;
    const rooms = dashboard.hotel_status?.rooms;
    const reservations = dashboard.upcoming_reservations ?? [];
    const pendingRequests =
      dashboard.needs_attention?.guest_requests ?? 0;

    return (
      <div className="space-y-8">
        <PageHeader
          title="Reception Dashboard"
          description="Manage daily arrivals, departures, reservations, and guest requests."
        />

        <section>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Today's Overview
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard
              title="Today's Check-ins"
              value={today?.check_ins ?? 0}
              description="Guests scheduled to arrive today"
            />

            <StatCard
              title="Today's Check-outs"
              value={today?.check_outs ?? 0}
              description="Guests scheduled to leave today"
            />

            <StatCard
              title="New Reservations"
              value={today?.new_reservations ?? 0}
              description="Reservations created today"
            />
          </div>
        </section>

        <section>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Room Status
          </h2>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
            <StatCard
              title="Total Rooms"
              value={rooms?.total ?? 0}
            />

            <StatCard
              title="Available"
              value={rooms?.available ?? 0}
            /><StatCard
              title="Occupied"
              value={rooms?.occupied ?? 0}
            />

            <StatCard
              title="Cleaning"
              value={rooms?.cleaning ?? 0}
            />

            <StatCard
              title="Maintenance"
              value={rooms?.maintenance ?? 0}
            />
          </div>

          <p className="mt-3 text-sm text-gray-500">
            Room status is displayed for operational reference.
          </p>
        </section>

        <section>
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-gray-900">
              Upcoming Reservations
            </h2>

            <Link
              href="/reservations"
              className="text-sm font-medium text-blue-600 hover:text-blue-700"
            >
              View all →
            </Link>
          </div>

          {reservations.length === 0 ? (
            <div className={cardClass}>
              <p className="text-sm text-gray-500">
                No upcoming reservations to display.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold text-gray-600">
                      Guest
                    </th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-600">
                      Room
                    </th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-600">
                      Check-in
                    </th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-600">
                      Check-out
                    </th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-600">
                      Status
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {reservations.map((reservation) => (
                    <tr key={reservation.id}>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-900">
                        {reservation.guest}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                        {reservation.room}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                        {reservation.check_in}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                        {reservation.check_out}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                          {reservation.status.replaceAll("_", " ")}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Guest Requests
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <StatCard
              title="Pending Requests"
              value={pendingRequests}
              description="Requests awaiting attention"
            />

            <StatCard
              title="Unread Notifications"
              value={unreadNotifications}
              description="Notifications that have not been read"
            />
          </div>
        </section><section>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Quick Access
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <ActionCard
              title="Reservations"
              description="View and manage guest reservations."
              href="/reservations"
            />

            <ActionCard
              title="Guests"
              description="View guest records and information."
              href="/guests"
            />

            <ActionCard
              title="Guest Requests"
              description="Review and follow up on guest requests."
              href="/guest-requests"
            />

            <ActionCard
              title="Notifications"
              description="Check your latest notifications."
              href="/notifications"
            />
          </div>
        </section>

        <NotificationsCard
          unreadNotifications={unreadNotifications}
        />
      </div>
    );
  }

  // Housekeeping Dashboard
  if (role === "HOUSEKEEPING") {
    const tasks = dashboard.my_tasks;
    const requests = dashboard.guest_requests;
    const rooms = dashboard.hotel_status?.rooms;

    return (
      <div className="space-y-8">
        <PageHeader
          title="Housekeeping Dashboard"
          description="Manage your assigned housekeeping tasks and related guest requests."
        />

        <section>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            My Tasks
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard title="Total Tasks" value={tasks?.total ?? 0} description="Tasks assigned to you" />
            <StatCard title="Pending Tasks" value={tasks?.pending ?? 0} description="Tasks waiting to start" />
            <StatCard title="In Progress" value={tasks?.in_progress ?? 0} description="Tasks currently in progress" />
            <StatCard title="Completed Tasks" value={tasks?.completed ?? 0} description="Tasks completed" />
          </div>
        </section>

        <section>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Guest Requests
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <StatCard title="Pending Requests" value={requests?.pending ?? 0} />
            <StatCard title="Requests In Progress" value={requests?.in_progress ?? 0} />
          </div>
        </section>

        <section>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Room Overview
          </h2>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
            <StatCard title="Total Rooms" value={rooms?.total ?? 0} />
            <StatCard title="Available" value={rooms?.available ?? 0} />
            <StatCard title="Occupied" value={rooms?.occupied ?? 0} />
            <StatCard title="Cleaning" value={rooms?.cleaning ?? 0} />
            <StatCard title="Maintenance" value={rooms?.maintenance ?? 0} />
          </div>

          <p className="mt-3 text-sm text-gray-500">
            Room information is read-only. You cannot change room status from this dashboard.
          </p>
        </section>

        <section>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Quick Access
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <ActionCard title="My Housekeeping Tasks" description="View and manage your assigned tasks." href="/housekeeping" />
            <ActionCard title="Guest Requests" description="Review housekeeping-related guest requests." href="/guest-requests" />
            <ActionCard title="Rooms" description="View room status without editing it." href="/rooms" />
            <ActionCard title="Notifications" description="Check your latest notifications." href="/notifications" />
          </div>
        </section><NotificationsCard unreadNotifications={unreadNotifications} />
      </div>
    );
  }

  // Maintenance Dashboard
  if (role === "MAINTENANCE") {
    const maintenance = dashboard.my_maintenance;
    const requests = dashboard.guest_requests;

    return (
      <div className="space-y-8">
        <PageHeader
          title="Maintenance Dashboard"
          description="Track your assigned maintenance tickets and related guest requests."
        />

        <section>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            My Maintenance Tickets
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard title="Total Tickets" value={maintenance?.total ?? 0} />
            <StatCard title="Open Tickets" value={maintenance?.open ?? 0} />
            <StatCard title="In Progress" value={maintenance?.in_progress ?? 0} />
            <StatCard title="Urgent Tickets" value={maintenance?.urgent ?? 0} />
          </div>
        </section>

        <section>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Maintenance Requests
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <StatCard title="Pending Requests" value={requests?.pending ?? 0} />
            <StatCard title="Requests In Progress" value={requests?.in_progress ?? 0} />
          </div>
        </section>

        <section>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Quick Access
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ActionCard title="Maintenance Tickets" description="Open your maintenance workspace." href="/maintenance" />
            <ActionCard title="Guest Requests" description="View maintenance-related guest requests." href="/guest-requests" />
            <ActionCard title="Notifications" description="Check your latest notifications." href="/notifications" />
          </div>
        </section>

        <NotificationsCard unreadNotifications={unreadNotifications} />
      </div>
    );
  }

  // Inventory Dashboard
  if (role === "INVENTORY") {
    const inventory = dashboard.inventory;

    return (
      <div className="space-y-8">
        <PageHeader
          title="Inventory Dashboard"
          description="Monitor inventory levels and identify items that need restocking."
        />

        <section>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Inventory Overview
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <StatCard title="Total Inventory Items" value={inventory?.total_items ?? 0} />
            <StatCard title="Low Stock Items" value={inventory?.low_stock ?? 0} description="Items that may need restocking" />
          </div>
        </section>

        <section>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Quick Access
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ActionCard title="Inventory" description="View and manage inventory items." href="/inventory" />
            <ActionCard title="Purchasing" description="Open the purchasing section." href="/purchasing" />
            <ActionCard title="Notifications" description="Check your latest notifications." href="/notifications" />
          </div>
        </section>

        <NotificationsCard unreadNotifications={unreadNotifications} />
      </div>
    );
  }

  return (
    <div className={cardClass}>
      <h1 className="text-xl font-bold text-gray-900">
        Dashboard
      </h1>

      <p className="mt-2 text-gray-600">
        Your dashboard is not configured for this role yet.
      </p>
    </div>
  );
}