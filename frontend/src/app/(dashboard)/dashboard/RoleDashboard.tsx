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
<Link
href={href}
className={"${cardClass} block"}
>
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

export default function RoleDashboard({
dashboard,
}: RoleDashboardProps) {
const role = dashboard.role;

const unreadNotifications =
dashboard.needs_attention?.unread_notifications ?? 0;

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
        <StatCard
          title="Total Tasks"
          value={tasks?.total ?? 0}
          description="Tasks assigned to you"
        />

        <StatCard
          title="Pending Tasks"
          value={tasks?.pending ?? 0}
          description="Tasks waiting to start"
        />

        <StatCard
          title="In Progress"
          value={tasks?.in_progress ?? 0}
          description="Tasks currently in progress"
        />

        <StatCard
          title="Completed Tasks"
          value={tasks?.completed ?? 0}
          description="Tasks completed"
        />
      </div>
    </section>

    <section>
      <h2 className="mb-4 text-lg font-semibold text-gray-900">
        Guest Requests
      </h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard
          title="Pending Requests"
          value={requests?.pending ?? 0}
        />

        <StatCard
          title="Requests In Progress"
          value={requests?.in_progress ?? 0}
        />
      </div>
    </section>

    <section>
      <h2 className="mb-4 text-lg font-semibold text-gray-900">
        Room Overview
      </h2>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
        <StatCard
          title="Total Rooms"
          value={rooms?.total ?? 0}
        />

        <StatCard
          title="Available"
          value={rooms?.available ?? 0}
        />

        <StatCard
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
        Room information is read-only. You cannot change room
        status from this dashboard.
      </p>
    </section>

    <section>
      <h2 className="mb-4 text-lg font-semibold text-gray-900">
        Quick Access
      </h2><div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ActionCard
          title="My Housekeeping Tasks"
          description="View and manage your assigned tasks."
          href="/housekeeping"
        />

        <ActionCard
          title="Guest Requests"
          description="Review housekeeping-related guest requests."
          href="/guest-requests"
        />

        <ActionCard
          title="Rooms"
          description="View room status without editing it."
          href="/rooms"
        />

        <ActionCard
          title="Notifications"
          description="Check your latest notifications."
          href="/notifications"
        />
      </div>
    </section>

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
  </div>
);

}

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
        <StatCard
          title="Total Tickets"
          value={maintenance?.total ?? 0}
        />

        <StatCard
          title="Open Tickets"
          value={maintenance?.open ?? 0}
        />

        <StatCard
          title="In Progress"
          value={maintenance?.in_progress ?? 0}
        />

        <StatCard
          title="Urgent Tickets"
          value={maintenance?.urgent ?? 0}
        />
      </div>
    </section>

    <section>
      <h2 className="mb-4 text-lg font-semibold text-gray-900">
        Maintenance Requests
      </h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard
          title="Pending Requests"
          value={requests?.pending ?? 0}
        />

        <StatCard
          title="Requests In Progress"
          value={requests?.in_progress ?? 0}
        />
      </div>
    </section>

    <section>
      <h2 className="mb-4 text-lg font-semibold text-gray-900">
        Quick Access
      </h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <ActionCard
          title="Maintenance Tickets"
          description="Open your maintenance workspace."
          href="/maintenance"
        />

        <ActionCard
          title="Guest Requests"
          description="View maintenance-related guest requests."
          href="/guest-requests"
        />

        <ActionCard
          title="Notifications"
          description="Check your latest notifications."
          href="/notifications"
        />
      </div>
    </section>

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
  </div>
);

}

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
      </h2><div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard
          title="Total Inventory Items"
          value={inventory?.total_items ?? 0}
        />

        <StatCard
          title="Low Stock Items"
          value={inventory?.low_stock ?? 0}
          description="Items that may need restocking"
        />
      </div>
    </section>

    <section>
      <h2 className="mb-4 text-lg font-semibold text-gray-900">
        Quick Access
      </h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <ActionCard
          title="Inventory"
          description="View and manage inventory items."
          href="/inventory"
        />

        <ActionCard
          title="Purchasing"
          description="Open the purchasing section."
          href="/purchasing"
        />

        <ActionCard
          title="Notifications"
          description="Check your latest notifications."
          href="/notifications"
        />
      </div>
    </section>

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
  </div>
);

}

return (
<div className="rounded-2xl border border-gray-200 bg-white p-8">
<h1 className="text-xl font-bold text-gray-900">
Dashboard
</h1>

  <p className="mt-2 text-gray-600">
    Your dashboard is not configured for this role yet.
  </p>
</div>

);
}