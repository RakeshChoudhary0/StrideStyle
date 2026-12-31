"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Menu } from "lucide-react";
import { useAdminAuth } from "@/store/auth";
import { Skeleton } from "@/components/ui/Skeleton";
import AdminSidebar from "./AdminSidebar";

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { admin, loading, hydrated, initialize } = useAdminAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isLogin = pathname === "/admin/login";

  useEffect(() => {
    if (isLogin) return;
    if (!hydrated) void initialize();
  }, [isLogin, hydrated, initialize]);

  useEffect(() => {
    if (isLogin) return;
    if (!loading && hydrated && !admin) router.replace("/admin/login");
  }, [isLogin, loading, hydrated, admin, router]);

  if (isLogin) return <>{children}</>;

  if (loading || !hydrated || !admin) {
    return (
      <div className="min-h-screen bg-zinc-50 p-6">
        <div className="mx-auto max-w-6xl space-y-6">
          <Skeleton className="h-14 w-full" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-28 w-full" />
            ))}
          </div>
          <Skeleton className="h-80 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-zinc-50 text-zinc-950">
      <AdminSidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-zinc-200 bg-white px-4 md:hidden">
          <button type="button" onClick={() => setMobileOpen(true)} aria-label="Open admin menu" className="cursor-pointer rounded-md p-2 text-zinc-700 hover:bg-zinc-100">
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-bold uppercase tracking-tight">StrideStyle Admin</span>
          <span className="w-8" />
        </header>
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div key={pathname} className="mx-auto w-full max-w-[1360px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
