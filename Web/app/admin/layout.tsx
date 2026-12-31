import { Suspense } from "react";
import AdminShell from "@/components/admin/AdminShell";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-zinc-50 p-6">
          <div className="mx-auto max-w-6xl animate-pulse space-y-4">
            <div className="h-14 w-full bg-zinc-200" />
            <div className="h-64 w-full bg-zinc-200" />
          </div>
        </div>
      }
    >
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
