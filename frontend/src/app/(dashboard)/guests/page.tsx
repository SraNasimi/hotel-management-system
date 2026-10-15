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

function getGuestName(guest: Guest) {
return `${guest.first_name} ${guest.last_name}`.trim() || `Guest #${guest.id}`;
}

function getGuestInitials(guest: Guest) {
const first = guest.first_name?.trim().charAt(0) || "";
const last = guest.last_name?.trim().charAt(0) || "";

return `${first}${last}`.toUpperCase() || "G";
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
    error instanceof Error
      ? error.message
      : "An unexpected error occurred."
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
    error instanceof Error
      ? error.message
      : "An unexpected error occurred."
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

return guests.filter((guest) => {
  const searchableValues = [
    guest.first_name,
    guest.last_name,
    getGuestName(guest),
    guest.phone,
    guest.email,
    guest.national_id,
    guest.nationality,
  ];

  return searchableValues.some((value) =>
    (value || "").toLowerCase().includes(query)
  );
});

}, [guests, search]);

const guestsWithContact = guests.filter(
(guest) => Boolean(guest.phone?.trim() || guest.email?.trim())
).length;

const nationalityCount = new Set(
guests
.map((guest) => guest.nationality?.trim().toLowerCase())
.filter(Boolean)
).size;

const hasSearch = Boolean(search.trim());

function clearSearch() {
setSearch("");
}

function closeGuestForm() {
setShowAddForm(false);
setEditingGuest(null);
}

return (
<main className="min-w-0 p-4 sm:p-6 lg:p-8">
<div className="mx-auto max-w-7xl space-y-6 sm:space-y-8">
{/* Header */}
<header className="flex flex-col gap-4 border-b border-gray-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
<div className="min-w-0">
<p className="mb-1 text-sm font-medium text-gray-500">
Hotel Operations
</p>

        <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
          Guests
        </h1>

        <p className="mt-2 max-w-3xl text-sm leading-6 text-gray-500 sm:text-base">
          Manage hotel guests and their contact information.
        </p>
      </div><button
        type="button"
        onClick={() => {
          setEditingGuest(null);
          setShowAddForm(true);
        }}
        className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-xl bg-slate-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
      >
        <span className="text-lg" aria-hidden="true">
          +
        </span>
        Add Guest
      </button>
    </header>

    {/* Summary Cards */}
    <section
      aria-label="Guest summary"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
    >
      <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-gray-500">
              Total Guests
            </p>

            <p className="mt-3 text-3xl font-bold tracking-tight text-gray-900">
              {guests.length}
            </p>
          </div>

          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-600">
            <span aria-hidden="true">♙</span>
          </div>
        </div>

        <p className="mt-3 text-sm leading-5 text-gray-500">
          All registered guest records
        </p>
      </article>

      <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-gray-500">
              Contact Information
            </p>

            <p className="mt-3 text-3xl font-bold tracking-tight text-gray-900">
              {guestsWithContact}
            </p>
          </div>

          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-xl text-emerald-600">
            <span aria-hidden="true">@</span>
          </div>
        </div>

        <p className="mt-3 text-sm leading-5 text-gray-500">
          Guests with a phone number or email
        </p>
      </article>

      <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md sm:col-span-2 xl:col-span-1">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-gray-500">
              Nationalities
            </p>

            <p className="mt-3 text-3xl font-bold tracking-tight text-gray-900">
              {nationalityCount}
            </p>
          </div>

          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-xl text-violet-600">
            <span aria-hidden="true">◎</span>
          </div>
        </div>

        <p className="mt-3 text-sm leading-5 text-gray-500">
          Different nationalities recorded
        </p>
      </article>
    </section>

    {/* Search & Filter — same structure as Rooms */}
    {!loading && guests.length > 0 && (
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setShowSearch((previous) => !previous)}
          aria-expanded={showSearch}
          aria-controls="guest-filters"
          className="flex w-full items-center justify-between px-5 py-4 text-left transition hover:bg-gray-50"
        >
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-slate-700">
              🔍 Search & Filter
            </span>

            {hasSearch && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                Active
              </span>
            )}
          </div><span className="text-sm text-slate-400" aria-hidden="true">
            {showSearch ? "⌃" : "⌄"}
          </span>
        </button>

        {showSearch && (
          <div
            id="guest-filters"
            className="border-t border-slate-100 px-5 py-5"
          >
            <div className="grid gap-4 md:grid-cols-3">
              <div className="md:col-span-2">
                <label
                  htmlFor="guest-search"
                  className="mb-1.5 block text-xs font-medium text-slate-600"
                >
                  Guest Information
                </label>

                <input
                  id="guest-search"
                  type="text"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Name, phone, email, nationality..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-slate-400"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-slate-500" aria-live="polite">
                Showing{" "}
                <span className="font-medium text-slate-700">
                  {filteredGuests.length}
                </span>{" "}
                of{" "}
                <span className="font-medium text-slate-700">
                  {guests.length}
                </span>{" "}
                guests
              </p>

              <div className="flex items-center justify-end gap-4">
                {hasSearch && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    className="text-sm font-medium text-slate-600 transition hover:text-slate-900"
                  >
                    Clear Filters
                  </button>
                )}

              </div>
            </div>
          </div>
        )}
      </section>
    )}

    {/* Loading */}
    {loading && (
      <div
        className="rounded-2xl border border-gray-200 bg-white p-10 text-center shadow-sm"
        role="status"
        aria-live="polite"
      >
        <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-4 border-gray-200 border-t-blue-600" />

        <p className="text-sm font-medium text-gray-700">
          Loading guests...
        </p>

        <p className="mt-1 text-sm text-gray-500">
          Please wait while guest records are loaded.
        </p>
      </div>
    )}

    {/* Empty State */}
    {!loading && guests.length === 0 && (
      <div className="rounded-2xl border border-gray-200 bg-white px-5 py-12 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-2xl text-blue-600">
          <span aria-hidden="true">♙</span>
        </div>

        <h2 className="mt-4 text-lg font-semibold text-gray-900">
          No guests found
        </h2>

        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">
          There are no guests registered in the system yet.
        </p>

        <button
          type="button"
          onClick={() => {
            setEditingGuest(null);
            setShowAddForm(true);
          }}
          className="mt-5 inline-flex min-h-10 items-center justify-center rounded-xl bg-slate-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-800"
        >
          + Add Guest
        </button>
      </div>
    )}{/* No Search Results */}
    {!loading &&
      guests.length > 0 &&
      filteredGuests.length === 0 && (
        <div className="rounded-2xl border border-gray-200 bg-white px-5 py-12 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gray-100 text-2xl text-gray-500">
            <span aria-hidden="true">⌕</span>
          </div>

          <h2 className="mt-4 text-lg font-semibold text-gray-900">
            No guests match your search
          </h2>

          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">
            Try another search term or clear the current search.
          </p>

          <button
            type="button"
            onClick={clearSearch}
            className="mt-5 inline-flex min-h-10 items-center justify-center rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
          >
            Clear Search
          </button>
        </div>
      )}

    {/* Guests Table */}
    {!loading && filteredGuests.length > 0 && (
      <section className="min-w-0 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-gray-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <h2 className="text-base font-semibold text-gray-900">
              Guest Directory
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Guest details and contact information.
            </p>
          </div>

          <span className="inline-flex self-start rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
            {filteredGuests.length}{" "}
            {filteredGuests.length === 1 ? "guest" : "guests"}
          </span>
        </div>

        <div className="min-w-0 overflow-x-auto">
          <table className="w-full min-w-[900px] text-left">
            <thead className="border-b border-gray-200 bg-gray-50">
              <tr>
                {[
                  "Guest",
                  "Phone",
                  "Email",
                  "Nationality",
                  "National ID",
                  "Added",
                  "Actions",
                ].map((heading) => (
                  <th
                    key={heading}
                    scope="col"
                    className="whitespace-nowrap px-4 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {filteredGuests.map((guest) => (
                <tr
                  key={guest.id}
                  className="transition-colors hover:bg-blue-50/40"
                >
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-sm font-bold text-blue-700">
                        {getGuestInitials(guest)}
                      </div>

                      <div className="min-w-0">
                        <p className="font-semibold text-gray-900">
                          {getGuestName(guest)}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          Guest #{guest.id}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-4 py-4 text-sm text-gray-600">
                    {guest.phone || "—"}
                  </td>

                  <td className="px-4 py-4 text-sm text-gray-600">
                    <span className="block max-w-[220px] truncate">
                      {guest.email || "—"}
                    </span>
                  </td><td className="px-4 py-4 text-sm text-gray-600">
                    {guest.nationality || "—"}
                  </td>

                  <td className="whitespace-nowrap px-4 py-4 text-sm text-gray-600">
                    {guest.national_id || "—"}
                  </td>

                  <td className="whitespace-nowrap px-4 py-4 text-sm text-gray-600">
                    {guest.created_at
                      ? new Date(guest.created_at).toLocaleDateString()
                      : "—"}
                  </td>

                  <td className="whitespace-nowrap px-4 py-4">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingGuest(guest);
                          setShowAddForm(true);
                        }}
                        className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeletingGuest(guest)}
                        className="rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-gray-950/50 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (
          event.target === event.currentTarget &&
          !deleting
        ) {
          setDeletingGuest(null);
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-guest-title"
        className="my-auto w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-xl text-red-600">
          <span aria-hidden="true">!</span>
        </div>

        <h2
          id="delete-guest-title"
          className="mt-4 text-xl font-bold text-gray-900"
        >
          Delete Guest?
        </h2>

        <p className="mt-3 text-sm leading-6 text-gray-600">
          Are you sure you want to delete{" "}
          <span className="font-semibold text-gray-900">
            {getGuestName(deletingGuest)}
          </span>
          ? This action cannot be undone.
        </p>

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={deleting}
            onClick={() => setDeletingGuest(null)}
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={deleting}
            onClick={() => void deleteGuest(deletingGuest.id)}className="inline-flex min-h-10 items-center justify-center rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {deleting ? "Deleting..." : "Delete Guest"}
          </button>
        </div>
      </div>
    </div>
  )}
</main>

);
}