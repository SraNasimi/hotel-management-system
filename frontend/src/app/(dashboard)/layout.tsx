import Sidebar from "@/components/Sidebar";
import GlobalErrorProvider from "@/components/GlobalErrorProvider";
import AuthGuard from "@/components/AuthGuard";

export default function DashboardLayout({
children,
}: Readonly<{
children: React.ReactNode;
}>) {
return (
<GlobalErrorProvider>
<AuthGuard>
<div className="flex min-h-screen w-full min-w-0 bg-slate-100">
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