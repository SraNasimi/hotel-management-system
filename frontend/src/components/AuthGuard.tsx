"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function AuthGuard({
children,
}: {
children: React.ReactNode;
}) {
const router = useRouter();
const [authorized, setAuthorized] = useState(false);

useEffect(() => {
const checkAuthentication = () => {
const token = localStorage.getItem("access_token");

  if (!token) {
    setAuthorized(false);
    router.replace("/login");
    return;
  }

  setAuthorized(true);
};

checkAuthentication();

const handlePageShow = () => {
  checkAuthentication();
};

window.addEventListener("pageshow", handlePageShow);

return () => {
  window.removeEventListener("pageshow", handlePageShow);
};

}, [router]);

if (!authorized) {
return (
<div className="flex min-h-screen items-center justify-center bg-slate-100">
<p className="text-sm text-slate-500">Checking authentication...</p>
</div>
);
}

return <>{children}</>;
}