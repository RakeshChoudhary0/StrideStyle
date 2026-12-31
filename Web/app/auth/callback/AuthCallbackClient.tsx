"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCustomerAuth } from "@/store/auth";
import { storeApi } from "@/lib/api";

export default function AuthCallbackClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setSession = useCustomerAuth((state) => state.setSession);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      const queryError = searchParams.get("error");
      if (queryError) {
        setError("Google sign-in failed. Please try again.");
        return;
      }
      if (searchParams.get("success") !== "1") {
        setError("Missing sign-in result. Please try again.");
        return;
      }
      try {
        const { user } = await storeApi.me();
        if (cancelled) return;
        setSession({ accessToken: "", refreshToken: "", user } as any);
        const next = searchParams.get("next") || "/account";
        router.replace(next.startsWith("/") && !next.startsWith("//") ? next : "/account");
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Google sign-in failed.");
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [router, searchParams, setSession]);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
      {error ? (
        <>
          <p className="border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</p>
          <a href="/account" className="mt-4 text-xs font-semibold text-indigo-600 hover:underline">
            Back to account
          </a>
        </>
      ) : (
        <p className="text-sm text-zinc-500">Completing sign-in…</p>
      )}
    </div>
  );
}
