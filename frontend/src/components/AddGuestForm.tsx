"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/i18n/LanguageProvider";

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
  const { language, direction } = useLanguage();
  const isPersian = language === "fa";

  const t = {
    title: guest
      ? isPersian
        ? "ویرایش مهمان"
        : "Edit Guest"
      : isPersian
        ? "افزودن مهمان"
        : "Add Guest",
    subtitle: guest
      ? isPersian
        ? "اطلاعات مهمان را به‌روزرسانی کنید."
        : "Update guest information."
      : isPersian
        ? "مهمان جدیدی به سیستم هتل اضافه کنید."
        : "Add a new guest to the hotel system.",
    firstName: isPersian ? "نام" : "First Name",
    lastName: isPersian ? "نام خانوادگی" : "Last Name",
    phone: isPersian ? "شماره تلفن" : "Phone",
    email: isPersian ? "ایمیل" : "Email",
    nationalId: isPersian ? "کد ملی" : "National ID",
    nationality: isPersian ? "ملیت" : "Nationality",
    notes: isPersian ? "توضیحات" : "Notes",
    phoneHint: isPersian
      ? "شماره تلفن باید دقیقاً ۱۱ رقم انگلیسی باشد."
      : "Enter exactly 11 English digits.",
    nationalIdHint: isPersian
      ? "اختیاری؛ در صورت وارد کردن، باید دقیقاً ۱۰ رقم انگلیسی باشد."
      : "Optional. If entered, exactly 10 English digits.",
    phoneError: isPersian
      ? "شماره تلفن باید دقیقاً شامل ۱۱ رقم انگلیسی باشد."
      : "Phone number must contain exactly 11 English digits.",
    nationalIdError: isPersian
      ? "کد ملی باید دقیقاً شامل ۱۰ رقم انگلیسی باشد."
      : "National ID must contain exactly 10 English digits.",
    requiredError: isPersian
      ? "وارد کردن نام و نام خانوادگی الزامی است."
      : "First name and last name are required.",
    addError: isPersian
      ? "افزودن مهمان با خطا مواجه شد."
      : "Failed to add guest.",
    updateError: isPersian
      ? "ویرایش اطلاعات مهمان با خطا مواجه شد."
      : "Failed to update guest.",
    cancel: isPersian ? "انصراف" : "Cancel",
    saving: isPersian ? "در حال ذخیره..." : "Saving...",
    saveChanges: isPersian ? "ذخیره تغییرات" : "Save Changes",
    addGuest: isPersian ? "افزودن مهمان" : "Add Guest",
    phonePlaceholder: "09123456789",
    nationalIdPlaceholder: isPersian
      ? "اختیاری - ۱۰ رقم"
      : "Optional - 10 digits",
  };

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
      errors.phone = t.phoneError;
    }

    if (form.national_id && !/^[0-9]{10}$/.test(form.national_id)) {
      errors.national_id = t.nationalIdError;
    }

    setFieldErrors(errors);

    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setFieldErrors({});

    if (!form.first_name.trim() || !form.last_name.trim()) {
      setError(t.requiredError);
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
            ? t.updateError
            : t.addError,
      );
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "w-full px-3 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-slate-300";

  return (
    <div
      dir={direction}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-xl">
        <div className="border-b border-slate-100 px-6 py-5">
          <h2 className="text-xl font-semibold text-slate-800">{t.title}</h2>

          <p className="mt-1 text-sm text-slate-500">{t.subtitle}</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 gap-5 p-6 md:grid-cols-2">
            {/* First Name */}
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                {t.firstName} <span className="text-red-500">*</span>
              </label>

              <input
                type="text"
                name="first_name"
                value={form.first_name}
                onChange={handleChange}
                required
                className={inputClass}
              />
            </div>

            {/* Last Name */}
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                {t.lastName} <span className="text-red-500">*</span>
              </label>

              <input
                type="text"
                name="last_name"
                value={form.last_name}
                onChange={handleChange}
                required
                className={inputClass}
              />
            </div>

            {/* Phone */}
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                {t.phone} <span className="text-red-500">*</span>
              </label>

              <input
                type="tel"
                name="phone"
                value={form.phone}
                onChange={handleChange}
                maxLength={11}
                inputMode="numeric"
                placeholder={t.phonePlaceholder}
                required
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby="guest-phone-error guest-phone-hint"
                className={`${inputClass} ${
                  fieldErrors.phone ? "border-red-400 focus:ring-red-200" : ""
                }`}
              />

              <p id="guest-phone-hint" className="mt-1 text-xs text-slate-400">
                {t.phoneHint}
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
              <label className="mb-2 block text-sm font-medium text-slate-700">
                {t.email}
              </label>

              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                className={inputClass}
              />
            </div>

            {/* National ID */}
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                {t.nationalId}
              </label>

              <input
                type="text"
                name="national_id"
                value={form.national_id}
                onChange={handleChange}
                maxLength={10}
                inputMode="numeric"
                placeholder={t.nationalIdPlaceholder}
                aria-invalid={Boolean(fieldErrors.national_id)}
                aria-describedby="guest-national-id-hint guest-national-id-error"
                className={`${inputClass} ${
                  fieldErrors.national_id
                    ? "border-red-400 focus:ring-red-200"
                    : ""
                }`}
              />

              <p
                id="guest-national-id-hint"
                className="mt-1 text-xs text-slate-400"
              >
                {t.nationalIdHint}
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
              <label className="mb-2 block text-sm font-medium text-slate-700">
                {t.nationality}
              </label>

              <input
                type="text"
                name="nationality"
                value={form.nationality}
                onChange={handleChange}
                className={inputClass}
              />
            </div>

            {/* Notes */}
            <div className="md:col-span-2">
              <label className="mb-2 block text-sm font-medium text-slate-700">
                {t.notes}
              </label>

              <textarea
                name="notes"
                value={form.notes}
                onChange={handleChange}
                rows={3}
                className={`${inputClass} resize-none`}
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mx-6 mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600"
            >
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3 border-t border-slate-100 px-6 py-4">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
            >
              {t.cancel}
            </button>

            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-50"
            >
              {loading ? t.saving : guest ? t.saveChanges : t.addGuest}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
