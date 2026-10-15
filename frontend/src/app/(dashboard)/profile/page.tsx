"use client";

import { useEffect, useState } from "react";
import {
  getProfile,
  updateProfile,
  changePassword,
  ProfileData,
} from "@/lib/profile";
import { useGlobalError } from "@/components/GlobalErrorProvider";

function EyeIcon({ hidden }: { hidden: boolean }) {
  return hidden ? (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z"
      />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  ) : (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 4.3A10 10 0 0 1 12 4c6 0 9.5 8 9.5 8a15 15 0 0 1-3.1 4.8M6.1 6.1A15 15 0 0 0 2.5 12s3.5 8 9.5 8a10 10 0 0 0 4.1-.9"
      />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="4" />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 21a8 8 0 0 1 16 0"
      />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <rect x="4" y="10" width="16" height="11" rx="2" />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M8 10V7a4 4 0 0 1 8 0v3"
      />
    </svg>
  );
}

function formatRole(role: string) {
  return (role || "")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

const inputClassName =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100";

const labelClassName =
  "mb-2 block text-sm font-medium text-slate-600";

const disabledInputClassName =
  "w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500";

export default function ProfilePage() {
  const { showGlobalError } = useGlobalError();

  const [user, setUser] = useState<ProfileData | null>(null);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  const [message, setMessage] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadProfile() {
      try {
        const data = await getProfile();

        if (!isMounted) return;setUser(data);
        setFirstName(data.first_name || "");
        setLastName(data.last_name || "");
        setEmail(data.email || "");
      } catch (error) {
        if (isMounted) {
          showGlobalError(
            error instanceof Error && error.message.trim()
              ? error.message
              : "Unable to load profile."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    void loadProfile();

    return () => {
      isMounted = false;
    };
  }, [showGlobalError]);

  async function handleSaveProfile(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setMessage("");

    if (!firstName.trim() || !lastName.trim()) {
      showGlobalError("First name and last name are required.");
      return;
    }

    if (!email.trim()) {
      showGlobalError("Email is required.");
      return;
    }

    setSaving(true);

    try {
      const updatedUser = await updateProfile({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim(),
      });

      setUser(updatedUser);
      setFirstName(updatedUser.first_name || "");
      setLastName(updatedUser.last_name || "");
      setEmail(updatedUser.email || "");
      setMessage("Profile updated successfully.");
    } catch (error) {
      showGlobalError(
        error instanceof Error && error.message.trim()
          ? error.message
          : "Unable to update profile."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setPasswordMessage("");
    setPasswordError("");

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError("Please fill in all password fields.");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError(
        "Your new password must contain at least 8 characters."
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordError(
        "Your new password must be different from your current password."
      );
      return;
    }

    setChangingPassword(true);

    try {
      await changePassword(
        currentPassword,
        newPassword,
        confirmPassword
      );

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);

      setPasswordMessage("Password changed successfully.");
    } catch (error) {
      showGlobalError(
        error instanceof Error && error.message.trim()
          ? error.message
          : "Unable to change password."
      );
    } finally {
      setChangingPassword(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-full p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-5xl animate-pulse">
          <div className="mb-8 h-8 w-48 rounded-lg bg-slate-200" />
          <div className="h-64 rounded-2xl bg-white" />
          <div className="mt-6 h-72 rounded-2xl bg-white" />
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-5xl rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <UserIcon />
          </div>

          <h2 className="text-lg font-semibold text-slate-800">
            Profile unavailable
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            Your profile could not be loaded. Please refresh the page and try again.
          </p>
        </div>
      </main>
    );
  }const initials =
    `${user.first_name?.charAt(0) || ""}${user.last_name?.charAt(0) || ""}`
      .trim()
      .toUpperCase() || user.username.charAt(0).toUpperCase();

  return (
    <main className="min-h-full p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <header className="mb-8">
          <p className="mb-1 text-sm font-medium text-slate-500">
            Account Settings
          </p>

          <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
            My Profile
          </h1>

          <p className="mt-2 text-sm text-slate-500 sm:text-base">
            Manage your personal information and account security.
          </p>
        </header>

        <div className="space-y-6">
          {/* Profile Information */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 p-5 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-slate-800 text-xl font-bold text-white">
                  {initials}
                </div>

                <div className="min-w-0">
                  <h2 className="break-words text-xl font-semibold text-slate-800">
                    {[user.first_name, user.last_name]
                      .filter(Boolean)
                      .join(" ") || user.username}
                  </h2>

                  <p className="mt-1 break-words text-sm text-slate-500">
                    @{user.username}
                  </p>

                  <span className="mt-3 inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                    {formatRole(user.role)}
                  </span>
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="p-5 sm:p-6">
              <div className="mb-6">
                <h3 className="text-base font-semibold text-slate-800">
                  Account Information
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Update the information associated with your account.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="username" className={labelClassName}>
                    Username
                  </label>

                  <input
                    id="username"
                    type="text"
                    value={user.username}
                    disabled
                    className={disabledInputClassName}
                  />

                  <p className="mt-1.5 text-xs text-slate-400">
                    Username cannot be changed here.
                  </p>
                </div>

                <div>
                  <label htmlFor="role" className={labelClassName}>
                    Role
                  </label>

                  <input
                    id="role"
                    type="text"
                    value={formatRole(user.role)}
                    disabled
                    className={disabledInputClassName}
                  />
                </div>

                <div>
                  <label htmlFor="firstName" className={labelClassName}>
                    First Name
                  </label>

                  <input
                    id="firstName"
                    type="text"
                    value={firstName}
                    onChange={(event) => {
                      setFirstName(event.target.value);
                      setMessage("");}}
                    autoComplete="given-name"
                    maxLength={150}
                    required
                    className={inputClassName}
                    placeholder="Enter your first name"
                  />
                </div>

                <div>
                  <label htmlFor="lastName" className={labelClassName}>
                    Last Name
                  </label>

                  <input
                    id="lastName"
                    type="text"
                    value={lastName}
                    onChange={(event) => {
                      setLastName(event.target.value);
                      setMessage("");
                    }}
                    autoComplete="family-name"
                    maxLength={150}
                    required
                    className={inputClassName}
                    placeholder="Enter your last name"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="email" className={labelClassName}>
                    Email Address
                  </label>

                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setMessage("");
                    }}
                    autoComplete="email"
                    maxLength={254}
                    required
                    className={inputClassName}
                    placeholder="you@example.com"
                  />
                </div>
              </div>

              {message && (
                <div
                  role="status"
                  className="mt-5 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
                >
                  <span className="font-semibold" aria-hidden="true">
                    ✓
                  </span>
                  <p>{message}</p>
                </div>
              )}

              <div className="mt-6 flex justify-end border-t border-slate-100 pt-5">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-medium text-white transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  {saving && (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  )}

                  {saving ? "Saving Changes..." : "Save Changes"}
                </button>
              </div>
            </form>
          </section>

          {/* Change Password */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <LockIcon />
                </div>

                <div>
                  <h2 className="text-base font-semibold text-slate-800">
                    Change Password
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Update your password to help keep your account secure.
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleChangePassword} className="p-5 sm:p-6"><div className="space-y-5">
                {/* Current Password */}
                <div>
                  <label
                    htmlFor="currentPassword"
                    className={labelClassName}
                  >
                    Current Password
                  </label>

                  <div className="relative">
                    <input
                      id="currentPassword"
                      type={showCurrentPassword ? "text" : "password"}
                      value={currentPassword}
                      onChange={(event) => {
                        setCurrentPassword(event.target.value);
                        setPasswordError("");
                        setPasswordMessage("");
                      }}
                      autoComplete="current-password"
                      required
                      className={`${inputClassName} pr-12`}
                      placeholder="Enter your current password"
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setShowCurrentPassword((previous) => !previous)
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300"
                      aria-label={
                        showCurrentPassword
                          ? "Hide current password"
                          : "Show current password"
                      }
                    >
                      <EyeIcon hidden={showCurrentPassword} />
                    </button>
                  </div>
                </div>

                {/* New Password */}
                <div>
                  <label htmlFor="newPassword" className={labelClassName}>
                    New Password
                  </label>

                  <div className="relative">
                    <input
                      id="newPassword"
                      type={showNewPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(event) => {
                        setNewPassword(event.target.value);
                        setPasswordError("");
                        setPasswordMessage("");
                      }}
                      autoComplete="new-password"
                      minLength={8}
                      required
                      className={`${inputClassName} pr-12`}
                      placeholder="Enter your new password"
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setShowNewPassword((previous) => !previous)
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300"
                      aria-label={
                        showNewPassword
                          ? "Hide new password"
                          : "Show new password"
                      }
                    >
                      <EyeIcon hidden={showNewPassword} />
                    </button>
                  </div>

                  <p className="mt-1.5 text-xs text-slate-400">
                    Use at least 8 characters.
                  </p>
                </div>

                {/* Confirm Password */}
                <div>
                  <label
                    htmlFor="confirmPassword"
                    className={labelClassName}
                  >
                    Confirm New Password
                  </label><div className="relative">
                    <input
                      id="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(event) => {
                        setConfirmPassword(event.target.value);
                        setPasswordError("");
                        setPasswordMessage("");
                      }}
                      autoComplete="new-password"
                      minLength={8}
                      required
                      className={`${inputClassName} pr-12`}
                      placeholder="Confirm your new password"
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setShowConfirmPassword((previous) => !previous)
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300"
                      aria-label={
                        showConfirmPassword
                          ? "Hide confirm password"
                          : "Show confirm password"
                      }
                    >
                      <EyeIcon hidden={showConfirmPassword} />
                    </button>
                  </div>
                </div>
              </div>

              {passwordError && (
                <div
                  role="alert"
                  className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {passwordError}
                </div>
              )}

              {passwordMessage && (
                <div
                  role="status"
                  className="mt-5 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
                >
                  <span className="font-semibold" aria-hidden="true">
                    ✓
                  </span>
                  <p>{passwordMessage}</p>
                </div>
              )}

              <div className="mt-6 flex justify-end border-t border-slate-100 pt-5">
                <button
                  type="submit"
                  disabled={changingPassword}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-medium text-white transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  {changingPassword && (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  )}

                  {changingPassword
                    ? "Changing Password..."
                    : "Change Password"}
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </main>
  );
}