"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import AddGuestForm from "@/components/AddGuestForm";
import { useGlobalError } from "@/components/GlobalErrorProvider";

interface Guest {
id: number;
first_name: string;
last_name: string;
phone: string;
email: string;
national_id: string;
nationality: string;
notes: string;
created_at: string;
}

interface GuestListResponse {
results?: Guest[];
}

function getGuestList(data: Guest[] | GuestListResponse): Guest[] {
if (Array.isArray(data)) {
return data;
}

return Array.isArray(data?.results) ? data.results : [];
}

export default function GuestsPage() {
const { showGlobalError } = useGlobalError();

const [guests, setGuests] = useState<Guest[]>([]);
const [loading, setLoading] = useState(true);
const [showAddForm, setShowAddForm] = useState(false);
const [editingGuest, setEditingGuest] = useState<Guest | null>(null);
const [deletingGuest, setDeletingGuest] = useState<Guest | null>(null);
const [deleting, setDeleting] = useState(false);

const [showSearch, setShowSearch] = useState(false);
const [search, setSearch] = useState("");

const loadGuests = useCallback(async () => {
try {
setLoading(true);

  const data = await apiFetch("/guests/");
  setGuests(getGuestList(data));
} catch (error) {
  console.error("Failed to load guests:", error);
  showGlobalError(
  error instanceof Error ? error.message : "An unexpected error occurred."
);
} finally {
  setLoading(false);
}

}, [showGlobalError]);

useEffect(() => {
void loadGuests();
}, [loadGuests]);

async function deleteGuest(id: number) {
if (deleting) return;

try {
  setDeleting(true);

  await apiFetch(`/guests/${id}/`, {
    method: "DELETE",
  });

  setDeletingGuest(null);
  await loadGuests();
} catch (error) {
  console.error("Failed to delete guest:", error);
  showGlobalError(
  error instanceof Error ? error.message : "An unexpected error occurred."
);
} finally {
  setDeleting(false);
}

}

const filteredGuests = useMemo(() => {
const query = search.trim().toLowerCase();

if (!query) {
  return guests;
}

return guests.filter((guest) =>
  `${guest.first_name} ${guest.last_name}`
    .toLowerCase()
    .includes(query)
);

}, [guests, search]);

function clearSearch() {
setSearch("");
}

function closeGuestForm() {
setShowAddForm(false);
setEditingGuest(null);
}

return (
<main className="p-6 lg:p-8">
<div className="mx-auto max-w-6xl">
{/* Header */}
<div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
<div>
<p className="mb-1 text-sm text-slate-500">
Hotel Operations
</p>

        <h1 className="text-3xl font-bold text-slate-800">
          Guests
        </h1>

        <p className="mt-2 text-slate-500">
          Manage hotel guests and their contact information.
        </p>
      </div>

      <button
        type="button"
        onClick={() => {
          setEditingGuest(null);
          setShowAddForm(true);
        }}
        className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800"
      >
        + Add Guest
      </button>
    </div>

    {/* Search */}
    {!loading && guests.length > 0 && (
      <div className="mb-6">
        <button
          type="button"
          onClick={() => setShowSearch((value) => !value)}
          className="flex items-center gap-2 text-sm font-medium text-slate-700 transition hover:text-slate-900"
        >
          🔍 Search
          <span className="text-xs text-slate-400">
            {showSearch ? "▲" : "▼"}
          </span>
        </button>

        {showSearch && (
          <div className="mt-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Guest name
                </label><input
                  type="text"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search by first or last name..."
                  className="w-full rounded-lg border border-slate-200 px-4 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                />
              </div>

              {search && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                >
                  Clear Search
                </button>
              )}
            </div>
          </div>
        )}

        {showSearch && (
          <p className="mt-3 text-sm text-slate-500">
            Showing {filteredGuests.length} of {guests.length} guests
          </p>
        )}
      </div>
    )}

    {/* Loading */}
    {loading && (
      <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center text-slate-500">
        Loading guests...
      </div>
    )}

    {/* Empty */}
    {!loading && guests.length === 0 && (
      <div className="rounded-2xl border border-slate-100 bg-white p-10 text-center">
        <div className="mb-3 text-4xl">👤</div>

        <h2 className="text-lg font-semibold text-slate-800">
          No guests found
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          There are no guests registered in the system yet.
        </p>
      </div>
    )}

    {/* No search results */}
    {!loading &&
      guests.length > 0 &&
      filteredGuests.length === 0 && (
        <div className="rounded-2xl border border-slate-100 bg-white p-10 text-center">
          <div className="mb-3 text-4xl">🔍</div>

          <h2 className="text-lg font-semibold text-slate-800">
            No guests found
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            Try a different name or clear the search.
          </p>
        </div>
      )}

    {/* Guests Table */}
    {!loading && filteredGuests.length > 0 && (
      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b border-slate-100 bg-slate-50">
              <tr>
                <th className="px-6 py-4 text-xs font-semibold uppercase text-slate-500">
                  Guest
                </th>

                <th className="px-6 py-4 text-xs font-semibold uppercase text-slate-500">
                  Phone
                </th>

                <th className="px-6 py-4 text-xs font-semibold uppercase text-slate-500">
                  Email
                </th>

                <th className="px-6 py-4 text-xs font-semibold uppercase text-slate-500">
                  Nationality
                </th>

                <th className="px-6 py-4 text-xs font-semibold uppercase text-slate-500">
                  National ID
                </th>

                <th className="px-6 py-4 text-xs font-semibold uppercase text-slate-500">
                  Added
                </th>

                <th className="px-6 py-4 text-xs font-semibold uppercase text-slate-500">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {filteredGuests.map((guest) => (
                <tr
                  key={guest.id}
                  className="transition hover:bg-slate-50"
                >
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                        👤
                      </div><div>
                        <p className="font-medium text-slate-800">
                          {guest.first_name} {guest.last_name}
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                          Guest #{guest.id}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-6 py-5 text-sm text-slate-600">
                    {guest.phone || "—"}
                  </td>

                  <td className="px-6 py-5 text-sm text-slate-600">
                    {guest.email || "—"}
                  </td>

                  <td className="px-6 py-5 text-sm text-slate-600">
                    {guest.nationality || "—"}
                  </td>

                  <td className="px-6 py-5 text-sm text-slate-600">
                    {guest.national_id || "—"}
                  </td>

                  <td className="px-6 py-5 text-sm text-slate-500">
                    {guest.created_at
                      ? new Date(guest.created_at).toLocaleDateString()
                      : "—"}
                  </td>

                  <td className="whitespace-nowrap px-6 py-5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingGuest(guest);
                        setShowAddForm(true);
                      }}
                      className="text-sm font-medium text-slate-700 hover:text-slate-900"
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeletingGuest(guest)}
                      className="ml-4 text-sm font-medium text-red-600 hover:text-red-700"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )}
  </div>

  {/* Add / Edit Guest */}
  {showAddForm && (
    <AddGuestForm
      guest={editingGuest ?? undefined}
      onSuccess={() => {
        closeGuestForm();
        void loadGuests();
      }}
      onCancel={closeGuestForm}
    />
  )}

  {/* Delete Confirmation */}
  {deletingGuest && (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-xl">
        <div className="p-6">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-xl">
            🗑
          </div>

          <h2 className="text-xl font-semibold text-slate-800">
            Delete Guest?
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            Are you sure you want to delete{" "}
            <span className="font-medium text-slate-700">
              {deletingGuest.first_name} {deletingGuest.last_name}
            </span>
            ? This action cannot be undone.
          </p>

          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              disabled={deleting}
              onClick={() => setDeletingGuest(null)}
              className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={deleting}
              onClick={() => void deleteGuest(deletingGuest.id)}
              className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {deleting ? "Deleting..." : "Delete Guest"}
            </button>
          </div>
        </div>
      </div>
    </div>
  )}
</main>

);
}