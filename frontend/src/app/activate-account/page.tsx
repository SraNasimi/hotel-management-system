"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api";

interface ActivationResponse {
  detail?: string;
  username?: string;
  role?: string;
}

export default function ActivateAccountPage() {
  const router = useRouter();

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
      setError("Please enter your activation code.");
      return;
    }

    if (!form.username.trim()) {
      setError("Please choose a username.");
      return;
    }

    if (form.password.length < 1) {
      setError("Please enter a password.");
      return;
    }

    if (form.password !== form.confirm_password) {
      setError("Passwords do not match.");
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
        result.detail || "Your account has been activated successfully."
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
          : "Account activation failed. Please check your details."
      );
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-800 text-2xl text-white shadow-sm">
            H
          </div>

          <h1 className="mt-5 text-2xl font-bold tracking-tight text-gray-900">
            Activate Your Account
          </h1>

          <p className="mt-2 text-sm leading-6 text-gray-500">
            Enter the activation code provided by your hotel manager to create
            your account.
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
                Redirecting you to the login page...
              </p>
            </div>
          )}<form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="activation_code"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Activation Code
              </label>

              <input
                id="activation_code"
                name="activation_code"
                value={form.activation_code}
                onChange={handleChange}
                required
                autoComplete="off"
                spellCheck={false}
                placeholder="Enter the code from your manager"
                className={`${inputClass} font-mono`}
              />

              <p className="mt-1.5 text-xs leading-5 text-gray-500">
                This code can only be used once.
              </p>
            </div>

            <div>
              <label
                htmlFor="username"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Username
              </label>

              <input
                id="username"
                name="username"
                value={form.username}
                onChange={handleChange}
                required
                maxLength={150}
                autoComplete="username"
                placeholder="Choose a username"
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Email <span className="font-normal text-gray-400">(Optional)</span>
              </label>

              <input
                id="email"
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                autoComplete="email"
                placeholder="you@example.com"
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Password
              </label>

              <input
                id="password"
                name="password"
                type="password"
                value={form.password}
                onChange={handleChange}
                required
                autoComplete="new-password"
                placeholder="Create a strong password"
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="confirm_password"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Confirm Password
              </label>

              <input
                id="confirm_password"
                name="confirm_password"
                type="password"
                value={form.confirm_password}
                onChange={handleChange}
                required
                autoComplete="new-password"
                placeholder="Enter your password again"
                className={inputClass}
              />
            </div>

            <button
              type="submit"
              disabled={loading || Boolean(success)}
              className="flex min-h-12 w-full items-center justify-center rounded-xl bg-slate-800 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading
                ? "Activating Account..."
                : success
                  ? "Account Activated"
                  : "Activate Account"}
            </button>
          </form><div className="mt-6 border-t border-gray-100 pt-5 text-center">
            <p className="text-sm text-gray-500">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-semibold text-blue-700 hover:text-blue-800"
              >
                Sign In
              </Link>
            </p>
          </div>
        </div>

        <p className="mt-6 text-center text-xs leading-5 text-gray-400">
          Your system role is assigned by the hotel manager and cannot be
          changed during activation.
        </p>
      </div>
    </main>
  );
}