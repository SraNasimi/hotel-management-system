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
  const [fieldErrors, setFieldErrors] = useState<{
    phone?: string;
    national_id?: string;
  }>({});

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    const { name, value } = e.target;

    // شماره تلفن و کد ملی فقط ارقام انگلیسی را قبول می‌کنند.
    if (name === "phone" || name === "national_id") {
      if (!/^[0-9]*$/.test(value)) {
        return;
      }

      const maxLength = name === "phone" ? 11 : 10;

      if (value.length > maxLength) {
        return;
      }

      setFieldErrors((previous) => ({
        ...previous,
        [name]: undefined,
      }));
    }

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function validateForm() {
    const errors: {
      phone?: string;
      national_id?: string;
    } = {};

    if (!/^[0-9]{11}$/.test(form.phone)) {
      errors.phone = "Phone number must contain exactly 11 English digits.";
    }

    if (form.national_id && !/^[0-9]{10}$/.test(form.national_id)) {
      errors.national_id =
        "National ID must contain exactly 10 English digits.";
    }

    setFieldErrors(errors);

    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setFieldErrors({});

    if (!form.first_name.trim() || !form.last_name.trim()) {
      setError("First name and last name are required.");
      return;
    }

    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);

      await apiFetch(guest ? `/guests/${guest.id}/` : "/guests/", {
        method: guest ? "PATCH" : "POST",
        body: JSON.stringify({
          ...form,
          first_name: form.first_name.trim(),
          last_name: form.last_name.trim(),
          phone: form.phone,
          national_id: form.national_id,
        }),
      });

      onSuccess();
    } catch (error) {
      console.error(error);
      setError(
        error instanceof Error
          ? error.message
          : guest
            ? "Failed to update guest."
            : "Failed to add guest.",
      );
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
                required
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
                required
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-slate-300"
              />
            </div>

            {/* Phone */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Phone *
              </label>

              <input
                type="tel"
                name="phone"
                value={form.phone}
                onChange={handleChange}
                maxLength={11}
                inputMode="numeric"
                placeholder="09123456789"
                required
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby="guest-phone-error guest-phone-hint"
                className={`w-full px-3 py-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-slate-300 ${
                  fieldErrors.phone
                    ? "border-red-400 focus:ring-red-200"
                    : "border-slate-200"
                }`}
              />

              <p id="guest-phone-hint" className="mt-1 text-xs text-slate-400">
                Enter exactly 11 English digits.
              </p>

              {fieldErrors.phone && (
                <p
                  id="guest-phone-error"
                  role="alert"
                  className="mt-1 text-xs text-red-600"
                >
                  {fieldErrors.phone}
                </p>
              )}
            </div>

            {/* Email */}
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

            {/* National ID */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                National ID
              </label>

              <input
                type="text"
                name="national_id"
                value={form.national_id}
                onChange={handleChange}
                maxLength={10}
                inputMode="numeric"
                placeholder="Optional - 10 digits"
                aria-invalid={Boolean(fieldErrors.national_id)}
                aria-describedby="guest-national-id-hint guest-national-id-error"
                className={`w-full px-3 py-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-slate-300 ${
                  fieldErrors.national_id
                    ? "border-red-400 focus:ring-red-200"
                    : "border-slate-200"
                }`}
              />

              <p
                id="guest-national-id-hint"
                className="mt-1 text-xs text-slate-400"
              >
                Optional. If entered, exactly 10 English digits.
              </p>

              {fieldErrors.national_id && (
                <p
                  id="guest-national-id-error"
                  role="alert"
                  className="mt-1 text-xs text-red-600"
                >
                  {fieldErrors.national_id}
                </p>
              )}
            </div>

            {/* Nationality */}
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

            {/* Notes */}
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
            <div
              role="alert"
              className="mx-6 mb-4 px-4 py-3 rounded-lg bg-red-50 text-red-600 text-sm"
            >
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
