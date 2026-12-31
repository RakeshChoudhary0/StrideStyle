"use client";

import { useState } from "react";
import Link from "next/link";
import { useCustomerAuth } from "@/store/auth";
import { storeApi } from "@/lib/api";
import type { SignupResponse } from "@/lib/api/storeApi";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import OtpVerifyForm from "./OtpVerifyForm";

type Mode = "login" | "signup";
type Step = "form" | "verify";

export default function AuthPanel({ next }: { next?: string } = {}) {
  const login = useCustomerAuth((state) => state.login);
  const signup = useCustomerAuth((state) => state.signup);
  const verifyOtp = useCustomerAuth((state) => state.verifyOtp);

  const [mode, setMode] = useState<Mode>("login");
  const [step, setStep] = useState<Step>("form");
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [verifyEmail, setVerifyEmail] = useState("");
  const [verifyPurpose, setVerifyPurpose] = useState<"signup" | "login">("signup");
  const [devCode, setDevCode] = useState<string | undefined>(undefined);
  const [googleBusy, setGoogleBusy] = useState(false);

  const reset = () => {
    setError(null);
    setStep("form");
    setDevCode(undefined);
  };

  const handleGoogle = async () => {
    setError(null);
    setGoogleBusy(true);
    try {
      const { url } = await storeApi.getGoogleUrl(next);
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in is not available.");
      setGoogleBusy(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "login") {
        try {
          await login(form.email, form.password);
          return;
        } catch (err) {
          const code = (err as { code?: string }).code;
          if (code === "EMAIL_NOT_VERIFIED") {
            const result = await storeApi.requestOtp({ email: form.email, purpose: "login" });
            setVerifyEmail(form.email);
            setVerifyPurpose("login");
            setDevCode(result.devCode);
            setStep("verify");
            return;
          }
          throw err;
        }
      } else {
        const result: SignupResponse = await signup({
          name: form.name,
          email: form.email,
          phone: form.phone,
          password: form.password,
        });
        if (result.session?.accessToken) return;
        setVerifyEmail(form.email);
        setVerifyPurpose("signup");
        setDevCode(result.otp?.devCode);
        setStep("verify");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  if (step === "verify") {
    return (
      <div className="mx-auto w-full max-w-md px-4 pb-32 pt-24 sm:px-6 md:pt-32">
        <div className="border border-border bg-surface p-6 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-widest text-text-muted">Verify Email</p>
          <h1 className="mt-1 font-display text-2xl font-medium tracking-tight text-foreground">Enter Code</h1>
          <div className="mt-6">
            <OtpVerifyForm
              email={verifyEmail}
              purpose={verifyPurpose}
              initialDevCode={devCode}
              verify={(code) => verifyOtp(verifyEmail, code, verifyPurpose)}
              onResend={() => storeApi.requestOtp({ email: verifyEmail, purpose: verifyPurpose })}
              onVerified={reset}
              onCancel={reset}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 pb-32 pt-24 sm:px-6 md:pt-32">
      <div className="border border-border bg-surface p-6 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-widest text-text-muted">Stride Style Account</p>
        <h1 className="mt-1 font-display text-2xl font-medium tracking-tight text-foreground">
          {mode === "login" ? "Sign In" : "Create Account"}
        </h1>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === "signup" && (
            <>
              <Input id="name" label="Full Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <Input id="phone" label="Phone" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} inputMode="tel" />
            </>
          )}
          <Input id="email" type="email" label="Email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Input id="password" type="password" label="Password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          {error && <p className="border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</p>}
          <Button type="submit" size="lg" className="w-full" isLoading={busy}>
            {mode === "login" ? "Sign In" : "Create Account"}
          </Button>
        </form>

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-border" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-text-muted">or</span>
          <div className="h-px flex-1 bg-border" />
        </div>
        <Button type="button" variant="outline" size="lg" className="w-full" isLoading={googleBusy} onClick={() => void handleGoogle()}>
          Continue with Google
        </Button>

        <button
          type="button"
          onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(null); }}
          className="mt-4 w-full cursor-pointer text-center text-xs font-semibold text-text-muted underline hover:text-foreground"
        >
          {mode === "login" ? "New to Stride Style? Create an account" : "Already have an account? Sign in"}
        </button>
        <p className="mt-3 text-center text-[11px] text-text-muted">
          <Link href="/store" className="hover:text-foreground">Continue shopping</Link>
        </p>
      </div>
    </div>
  );
}
