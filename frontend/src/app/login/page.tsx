"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { login } from "@/auth/auth";
import { useLanguage } from "@/i18n/LanguageProvider";

export default function LoginPage() {
  const router = useRouter();
  const { language, direction, toggleLanguage } = useLanguage();
  const isFa = language === "fa";

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      await login(username, password);
      router.push("/dashboard");
    } catch (error) {
      console.error(error);
      setUsername("");
      setPassword("");
      setError(
        isFa
          ? "نام کاربری یا رمز عبور اشتباه است."
          : "Username or password is incorrect.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      dir={direction}
      className="relative min-h-screen bg-slate-100 flex items-center justify-center p-6"
    >
      {/* Language Switch */}
      <button
        type="button"
        onClick={toggleLanguage}
        className="absolute top-6 right-6 flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className="h-4 w-4"
        >
          <circle cx="12" cy="12" r="10" />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M2 12h20M12 2a15.3 15.3 0 010 20M12 2a15.3 15.3 0 000 20"
          />
        </svg>

        {isFa ? "English" : "فارسی"}
      </button>

      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-slate-800">
            {isFa ? "سیستم مدیریت هتل" : "Hotel Management System"}
          </h1>

          <p className="mt-2 text-slate-500">
            {isFa ? "وارد حساب کاربری خود شوید" : "Sign in to your account"}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Username */}
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              {isFa ? "نام کاربری" : "Username"}
            </label>

            <input
              type="text"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
              dir="auto"
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-slate-800 outline-none focus:ring-2 focus:ring-slate-400"
              placeholder={
                isFa ? "نام کاربری خود را وارد کنید" : "Enter your username"
              }
            />
          </div>

          {/* Password */}
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              {isFa ? "رمز عبور" : "Password"}
            </label>

            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                dir="ltr"
                className={`w-full rounded-lg border border-slate-300 py-3 text-left text-slate-800 outline-none focus:ring-2 focus:ring-slate-400 ${
                  isFa ? "pl-12 pr-4" : "pl-4 pr-12"
                }`}
                placeholder={
                  isFa ? "رمز عبور خود را وارد کنید" : "Enter your password"
                }
              />

              <button
                type="button"
                onClick={() => setShowPassword((previous) => !previous)}
                className={`absolute top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-700 ${
                  isFa ? "left-3" : "right-3"
                }`}
                aria-label={
                  showPassword
                    ? isFa
                      ? "مخفی کردن رمز عبور"
                      : "Hide password"
                    : isFa
                      ? "نمایش رمز عبور"
                      : "Show password"
                }
              >
                {showPassword ? (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className="h-5 w-5"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M3 3l18 18"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M10.58 10.58a2 2 0 002.84 2.84"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M9.88 4.24A9.77 9.77 0 0112 4c5 0 8.5 4 9.5 8a10.5 10.5 0 01-3.1 4.8"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M6.1 6.1A10.5 10.5 0 002.5 12c1 4 4.5 8 9.5 8a9.77 9.77 0 004.12-.88"
                    />
                  </svg>
                ) : (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className="h-5 w-5"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z"
                    />
                    <circle cx="12" cy="12" r="2.5" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* Error */}
          {error && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
              {error}
            </p>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-slate-900 py-3 font-medium text-white transition hover:bg-slate-800 disabled:opacity-50"
          >
            {loading
              ? isFa
                ? "در حال ورود..."
                : "Signing in..."
              : isFa
                ? "ورود"
                : "Sign in"}
          </button>
        </form>
      </div>
    </main>
  );
}
