"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";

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

interface AddGuestFormProps {
  onSuccess: () => void;
  onCancel: () => void;
  guest?: Guest;
}

export default function AddGuestForm({
  onSuccess,
  onCancel,
  guest,
}: AddGuestFormProps) {
  const [form, setForm] = useState({
    first_name: guest?.first_name || "",
    last_name: guest?.last_name || "",
    phone: guest?.phone || "",
    email: guest?.email || "",
    national_id: guest?.national_id || "",
    nationality: guest?.nationality || "",
    notes: guest?.notes || "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (
      !form.first_name.trim() ||
      !form.last_name.trim() ||
      !form.phone.trim()
    ) {
      setError("First name, last name, and phone are required.");
      return;
    }

    try {
      setLoading(true);

      await apiFetch(guest ? `/guests/${guest.id}/` : "/guests/", {
        method: guest ? "PATCH" : "POST",
        body: JSON.stringify(form),
      });

      onSuccess();
    } catch (error) {
      console.error(error);
      setError(guest ? "Failed to update guest." : "Failed to add guest.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
      <div className="bg-white w-full max-w-2xl rounded-2xl shadow-xl">
        <div className="px-6 py-5 border-b border-slate-100">
          <h2 className="text-xl font-semibold text-slate-800">
            {guest ? "Edit Guest" : "Add Guest"}
          </h2>

          <p className="text-sm text-slate-500 mt-1">
            {guest
              ? "Update guest information."
              : "Add a new guest to the hotel system."}
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                First Name *
              </label>

              <input
                type="text"
                name="first_name"
                value={form.first_name}
                onChange={handleChange}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-slate-300"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Last Name *
              </label>

              <input
                type="text"
                name="last_name"
                value={form.last_name}
                onChange={handleChange}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-slate-300"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Phone *
              </label>

              <input
                type="text"
                name="phone"
                value={form.phone}
                onChange={handleChange}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-slate-300"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Email
              </label>

              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-slate-300"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                National ID
              </label>
              <input
                type="text"
                name="national_id"
                value={form.national_id}
                onChange={handleChange}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-slate-300"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Nationality
              </label>

              <input
                type="text"
                name="nationality"
                value={form.nationality}
                onChange={handleChange}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-slate-300"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Notes
              </label>

              <textarea
                name="notes"
                value={form.notes}
                onChange={handleChange}
                rows={3}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-slate-300 resize-none"
              />
            </div>
          </div>

          {error && (
            <div className="mx-6 mb-4 px-4 py-3 rounded-lg bg-red-50 text-red-600 text-sm">
              {error}
            </div>
          )}

          <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 rounded-lg border border-slate-200 text-slate-600 text-sm font-medium hover:bg-slate-50 transition"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition disabled:opacity-50"
            >
              {loading ? "Saving..." : guest ? "Save Changes" : "Add Guest"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
