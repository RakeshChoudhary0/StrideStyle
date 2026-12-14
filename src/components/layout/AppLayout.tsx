import * as React from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAppStore } from "@/store/useAppStore";
import { LOGIN_ROUTE } from "@/lib/routes";
import { Skeleton } from "@/components/ui/Skeleton";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { CommandPalette } from "./CommandPalette";

/** Shown while GET /auth/me decides whether the cookie is still valid. */
const AuthSkeleton: React.FC = () => (
  <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
    <div className="mx-auto w-full max-w-[1360px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-6 w-48" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full" />
        ))}
      </div>
      <Skeleton className="h-[320px] w-full" />
    </div>
  </div>
);

export const ProtectedRoute: React.FC = () => {
  const { auth } = useAppStore();
  const location = useLocation();

  // Wait for the server verdict before redirecting; a missing localStorage
  // entry is no longer proof that the user is signed out. This component is
  // the only place that redirects a signed-out visitor to the login page —
  // public routes render outside it and never wait on GET /auth/me.
  if (auth.isLoading) {
    return <AuthSkeleton />;
  }

  if (!auth.isAuthenticated) {
    return <Navigate to={LOGIN_ROUTE} state={{ from: location }} replace />;
  }

  return <AppLayout />;
};

export const AppLayout: React.FC = () => {
  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1360px]">
            <Outlet />
          </div>
        </main>
      </div>
      <CommandPalette />
    </div>
  );
};
