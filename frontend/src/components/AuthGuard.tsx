"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getApiBaseUrl } from "@/lib/apiBaseUrl";
import { refreshAccessToken } from "@/lib/api";
import { useLanguage } from "@/i18n/LanguageProvider";

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { language, direction } = useLanguage();
  const isPersian = language === "fa";

  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let isActive = true;

    const checkAuthentication = async () => {
      const accessToken = localStorage.getItem("access_token");

      if (accessToken) {
        if (isActive) {
          setAuthorized(true);
        }
        return;
      }

      const refreshToken = localStorage.getItem("refresh_token");

      if (!refreshToken) {
        if (isActive) {
          setAuthorized(false);
          router.replace("/login");
        }
        return;
      }

      try {
        const newAccessToken = await refreshAccessToken(getApiBaseUrl());

        if (!isActive) {
          return;
        }

        if (newAccessToken) {
          setAuthorized(true);
        } else {
          setAuthorized(false);
          router.replace("/login");
        }
      } catch {
        if (isActive) {
          setAuthorized(false);
          router.replace("/login");
        }
      }
    };

    void checkAuthentication();

    const handlePageShow = () => {
      void checkAuthentication();
    };

    window.addEventListener("pageshow", handlePageShow);

    return () => {
      isActive = false;
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [router]);

  if (!authorized) {
    return (
      <div
        dir={direction}
        className="flex min-h-screen items-center justify-center bg-slate-100"
      >
        <p className="text-sm text-slate-500">
          {isPersian
            ? "در حال بررسی احراز هویت..."
            : "Checking authentication..."}
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
