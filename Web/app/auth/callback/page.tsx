import { Suspense } from "react";
import AuthCallbackClient from "./AuthCallbackClient";

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md px-4 py-24 text-center text-sm text-zinc-500">Loading…</div>}>
      <AuthCallbackClient />
    </Suspense>
  );
}