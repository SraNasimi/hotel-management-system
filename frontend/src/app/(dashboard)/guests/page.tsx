"use client";

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import AddGuestForm from "@/components/AddGuestForm";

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

export default function GuestsPage() {
  const [guests, setGuests] = useState<Guest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingGuest, setEditingGuest] = useState<Guest | null>(null);
  const [deletingGuest, setDeletingGuest] = useState<Guest | null>(null);

  const [showSearch, setShowSearch] = useState(false);
  const [search, setSearch] = useState("");

  async function loadGuests() {
    try {
      setLoading(true);

      const data = await apiFetch("/guests/");
      setGuests(data.results ?? data);
      setError("");
    } catch (error) {
      console.error(error);
      setError("Failed to load guests.");
    } finally {
      setLoading(false);
    }
  }

  async function deleteGuest(id: number) {
    try {
      await apiFetch(`/guests/${id}/`, {
        method: "DELETE",
      });

      await loadGuests();
      setDeletingGuest(null);
    } catch (error) {
      console.error(error);
      setError("Failed to delete guest.");
    }
  }

  useEffect(() => {
    loadGuests();
  }, []);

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

  return (
    <main className="p-6 lg:p-8">
      <div className="max-w-6xl mx-auto">

        {/* Header */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <p className="text-sm text-slate-500 mb-1">
              Hotel Operations
            </p>

            <h1 className="text-3xl font-bold text-slate-800">
              Guests
            </h1>

            <p className="text-slate-500 mt-2">
              Manage hotel guests and their contact information.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingGuest(null);
              setShowAddForm(true);
            }}
            className="px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition"
          >
            + Add Guest
          </button>
        </div>

        {/* Search */}
        {!loading && !error && guests.length > 0 && (
          <div className="mb-6">
            <button
              type="button"
              onClick={() => setShowSearch((value) => !value)}
              className="flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-900 transition"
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
                    </label>

                    <input
                      type="text"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}placeholder="Search by first or last name..."
                      className="w-full rounded-lg border border-slate-200 px-4 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                    />
                  </div>

                  {search && (
                    <button
                      type="button"
                      onClick={clearSearch}
                      className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 transition"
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
          <div className="bg-white rounded-2xl border border-slate-100 p-8 text-center text-slate-500">
            Loading guests...
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div className="bg-red-50 border border-red-100 rounded-2xl p-6 text-red-600">
            {error}
          </div>
        )}

        {/* Empty */}
        {!loading && !error && guests.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-100 p-10 text-center">
            <div className="text-4xl mb-3">
              👤
            </div>

            <h2 className="text-lg font-semibold text-slate-800">
              No guests found
            </h2>

            <p className="text-sm text-slate-500 mt-2">
              There are no guests registered in the system yet.
            </p>
          </div>
        )}

        {/* No search results */}
        {!loading &&
          !error &&
          guests.length > 0 &&
          filteredGuests.length === 0 && (
            <div className="bg-white rounded-2xl border border-slate-100 p-10 text-center">
              <div className="text-4xl mb-3">
                🔍
              </div>

              <h2 className="text-lg font-semibold text-slate-800">
                No guests found
              </h2>

              <p className="text-sm text-slate-500 mt-2">
                Try a different name or clear the search.
              </p>
            </div>
          )}

        {/* Guests */}
        {!loading &&
          !error &&
          filteredGuests.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">

              <div className="overflow-x-auto">
                <table className="w-full text-left">

                  <thead className="bg-slate-50 border-b border-slate-100">
                    <tr>
                      <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase">
                        Guest
                      </th>

                      <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase">
                        Phone
                      </th>

                      <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase">
                        Email
                      </th>

                      <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase">
                        Nationality
                      </th>

                      <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase">
                        National ID
                      </th>

                      <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase">
                        Added
                      </th>

                      <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase">
                        Actions
                      </th>
                    </tr>
                  </thead><tbody className="divide-y divide-slate-100">
                    {filteredGuests.map((guest) => (
                      <tr
                        key={guest.id}
                        className="hover:bg-slate-50 transition"
                      >
                        <td className="px-6 py-5">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-600">
                              👤
                            </div>

                            <div>
                              <p className="font-medium text-slate-800">
                                {guest.first_name} {guest.last_name}
                              </p>

                              <p className="text-xs text-slate-400 mt-1">
                                Guest #{guest.id}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-5 text-sm text-slate-600">
                          {guest.phone}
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
                          {new Date(
                            guest.created_at
                          ).toLocaleDateString()}
                        </td>

                        <td className="px-6 py-5">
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
            setShowAddForm(false);
            setEditingGuest(null);
            loadGuests();
          }}
          onCancel={() => {
            setShowAddForm(false);
            setEditingGuest(null);
          }}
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
              </h2><p className="mt-2 text-sm leading-6 text-slate-500">
                Are you sure you want to delete{" "}
                <span className="font-medium text-slate-700">
                  {deletingGuest.first_name} {deletingGuest.last_name}
                </span>
                ? This action cannot be undone.
              </p>

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setDeletingGuest(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 transition"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={() => deleteGuest(deletingGuest.id)}
                  className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 transition"
                >
                  Delete Guest
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

    </main>
  );
}