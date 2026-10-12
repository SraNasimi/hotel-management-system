import Sidebar from "@/components/Sidebar";
import GlobalErrorProvider from "@/components/GlobalErrorProvider";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <GlobalErrorProvider>
      <div className="flex min-h-screen bg-slate-100">
        <Sidebar />

        <main className="flex-1 min-w-0">
          {children}
        </main>
      </div>
    </GlobalErrorProvider>
  );
}