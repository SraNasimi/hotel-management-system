"use client";

import Sidebar from "@/components/Sidebar";
import GlobalErrorProvider from "@/components/GlobalErrorProvider";
import AuthGuard from "@/components/AuthGuard";
import { useLanguage } from "@/i18n/LanguageProvider";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { direction } = useLanguage();

  return (
    <GlobalErrorProvider>
      <AuthGuard>
        <div
          dir={direction}
          className="flex min-h-screen w-full min-w-0 bg-slate-100"
        >
          <Sidebar />

          <main className="min-w-0 flex-1">
            <div className="mx-auto w-full max-w-[1800px] min-w-0 p-3 sm:p-5 lg:p-7">
              {children}
            </div>
          </main>
        </div>
      </AuthGuard>
    </GlobalErrorProvider>
  );
}
