"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/i18n/LanguageProvider";

interface ActivationResponse {
  detail?: string;
  username?: string;
  role?: string;
}

export default function ActivateAccountPage() {
  const router = useRouter();
  const { language, direction } = useLanguage();
  const isFa = language === "fa";

  const t = (en: string, fa: string) => (isFa ? fa : en);

  const [form, setForm] = useState({
    activation_code: "",
    username: "",
    email: "",
    password: "",
    confirm_password: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
    setSuccess("");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!form.activation_code.trim()) {
      setError(
        t(
          "Please enter your activation code.",
          "لطفاً کد فعال‌سازی را وارد کنید.",
        ),
      );
      return;
    }

    if (!form.username.trim()) {
      setError(
        t("Please choose a username.", "لطفاً یک نام کاربری انتخاب کنید."),
      );
      return;
    }

    if (form.password.length < 1) {
      setError(t("Please enter a password.", "لطفاً رمز عبور را وارد کنید."));
      return;
    }

    if (form.password !== form.confirm_password) {
      setError(t("Passwords do not match.", "رمزهای عبور مطابقت ندارند."));
      return;
    }

    try {
      setLoading(true);

      const result = (await apiFetch("/activate-account/", {
        method: "POST",
        body: JSON.stringify({
          activation_code: form.activation_code.trim(),
          username: form.username.trim(),
          email: form.email.trim(),
          password: form.password,
          confirm_password: form.confirm_password,
        }),
      })) as ActivationResponse;

      setSuccess(
        result.detail ||
          t(
            "Your account has been activated successfully.",
            "حساب کاربری شما با موفقیت فعال شد.",
          ),
      );

      setForm({
        activation_code: "",
        username: "",
        email: "",
        password: "",
        confirm_password: "",
      });

      window.setTimeout(() => {
        router.push("/login");
      }, 1800);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t(
              "Account activation failed. Please check your details.",
              "فعال‌سازی حساب ناموفق بود. لطفاً اطلاعات خود را بررسی کنید.",
            ),
      );
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

  return (
    <main
      dir={direction}
      className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-10"
    >
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-800 text-2xl text-white shadow-sm">
            H
          </div>

          <h1 className="mt-5 text-2xl font-bold tracking-tight text-gray-900">
            {t("Activate Your Account", "فعال‌سازی حساب کاربری")}
          </h1>

          <p className="mt-2 text-sm leading-6 text-gray-500">
            {t(
              "Enter the activation code provided by your hotel manager to create your account.",
              "برای ایجاد حساب کاربری، کد فعال‌سازی ارائه‌شده توسط مدیر هتل را وارد کنید.",
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
          {error && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-700"
            >
              {success}
              <p className="mt-1 text-xs">
                {t(
                  "Redirecting you to the login page...",
                  "در حال انتقال به صفحه ورود...",
                )}
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="activation_code"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                {t("Activation Code", "کد فعال‌سازی")}
              </label>

              <input
                id="activation_code"
                name="activation_code"
                value={form.activation_code}
                onChange={handleChange}
                required
                autoComplete="off"
                spellCheck={false}
                dir="ltr"
                placeholder={t(
                  "Enter the code from your manager",
                  "کد دریافتی از مدیر هتل را وارد کنید",
                )}
                className={`${inputClass} font-mono text-left`}
              />

              <p className="mt-1.5 text-xs leading-5 text-gray-500">
                {t(
                  "This code can only be used once.",
                  "این کد فقط یک بار قابل استفاده است.",
                )}
              </p>
            </div>

            <div>
              <label
                htmlFor="username"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                {t("Username", "نام کاربری")}
              </label>

              <input
                id="username"
                name="username"
                value={form.username}
                onChange={handleChange}
                required
                maxLength={150}
                autoComplete="username"
                dir="ltr"
                placeholder={t(
                  "Choose a username",
                  "یک نام کاربری انتخاب کنید",
                )}
                className={`${inputClass} text-left`}
              />
            </div>

            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                {t("Email", "ایمیل")}{" "}
                <span className="font-normal text-gray-400">
                  {t("(Optional)", "(اختیاری)")}
                </span>
              </label>

              <input
                id="email"
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                autoComplete="email"
                dir="ltr"
                placeholder="you@example.com"
                className={`${inputClass} text-left`}
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                {t("Password", "رمز عبور")}
              </label>

              <input
                id="password"
                name="password"
                type="password"
                value={form.password}
                onChange={handleChange}
                required
                autoComplete="new-password"
                dir="ltr"
                placeholder={t(
                  "Create a strong password",
                  "یک رمز عبور قوی ایجاد کنید",
                )}
                className={`${inputClass} text-left`}
              />
            </div>

            <div>
              <label
                htmlFor="confirm_password"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                {t("Confirm Password", "تکرار رمز عبور")}
              </label>

              <input
                id="confirm_password"
                name="confirm_password"
                type="password"
                value={form.confirm_password}
                onChange={handleChange}
                required
                autoComplete="new-password"
                dir="ltr"
                placeholder={t(
                  "Enter your password again",
                  "رمز عبور را دوباره وارد کنید",
                )}
                className={`${inputClass} text-left`}
              />
            </div>

            <button
              type="submit"
              disabled={loading || Boolean(success)}
              className="flex min-h-12 w-full items-center justify-center rounded-xl bg-slate-800 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading
                ? t("Activating Account...", "در حال فعال‌سازی حساب...")
                : success
                  ? t("Account Activated", "حساب فعال شد")
                  : t("Activate Account", "فعال‌سازی حساب")}
            </button>
          </form>

          <div className="mt-6 border-t border-gray-100 pt-5 text-center">
            <p className="text-sm text-gray-500">
              {t("Already have an account?", "قبلاً حساب کاربری ساخته‌اید؟")}{" "}
              <Link
                href="/login"
                className="font-semibold text-blue-700 hover:text-blue-800"
              >
                {t("Sign In", "ورود")}
              </Link>
            </p>
          </div>
        </div>

        <p className="mt-6 text-center text-xs leading-5 text-gray-400">
          {t(
            "Your system role is assigned by the hotel manager and cannot be changed during activation.",
            "نقش شما در سیستم توسط مدیر هتل تعیین می‌شود و هنگام فعال‌سازی قابل تغییر نیست.",
          )}
        </p>
      </div>
    </main>
  );
}
