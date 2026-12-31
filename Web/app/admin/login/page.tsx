"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Mail } from "lucide-react";
import { useAdminAuth } from "@/store/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export default function AdminLoginPage() {
  const router = useRouter();
  const { admin, loading, hydrated, initialize, login } = useAdminAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!hydrated) void initialize();
  }, [hydrated, initialize]);

  useEffect(() => {
    if (!loading && admin) router.replace("/admin");
  }, [loading, admin, router]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email, password, rememberMe);
      router.replace("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-foreground p-10 text-background lg:flex">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-sm bg-accent text-base font-bold text-accent-foreground">S</span>
          <span className="font-display text-xl font-medium tracking-tight">StrideStyle</span>
        </div>
        <div className="max-w-md space-y-4">
          <h1 className="font-display text-3xl font-medium leading-tight tracking-tight">Built for Indian streetwear operations at scale.</h1>
          <p className="text-sm leading-relaxed text-background/60">
            Manage Munk &amp; Murphy tees, CheatXCode trousers, live inventory, orders and payments from one console.
          </p>
        </div>
        <p className="text-xs text-background/50">StrideStyle Admin · Fastify API + MongoDB + Supabase</p>
      </div>

      <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16">
        <div className="mx-auto w-full max-w-[380px]">
          <h2 className="font-display text-2xl font-medium tracking-tight text-foreground">Sign in to StrideStyle</h2>
          <p className="mt-1.5 text-sm text-text-muted">Enter your store administrator credentials to continue.</p>

          <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
            {error && <div role="alert" className="border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">{error}</div>}
            <Input
              id="email"
              type="email"
              label="Work Email"
              required
              autoComplete="email"
              placeholder="admin@stridestyle.in"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <Input
              id="password"
              type="password"
              label="Password"
              required
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <label className="inline-flex items-center gap-2 text-xs text-text-secondary">
              <input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} />
              Remember me for 30 days
            </label>
            <Button type="submit" size="lg" className="w-full" isLoading={busy}>
              <Mail className="h-4 w-4" /> <Lock className="h-4 w-4" /> Sign In
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
