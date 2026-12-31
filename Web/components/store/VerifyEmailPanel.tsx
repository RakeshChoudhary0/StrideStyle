"use client";

import { useState } from "react";
import { useCustomerAuth } from "@/store/auth";
import { storeApi } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import OtpVerifyForm from "./OtpVerifyForm";

export default function VerifyEmailPanel() {
  const session = useCustomerAuth((state) => state.session);
  const verifyOtp = useCustomerAuth((state) => state.verifyOtp);
  const [devCode, setDevCode] = useState<string | undefined>(undefined);
  const [requesting, setRequesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requested, setRequested] = useState(false);

  const email = session?.user.email ?? "";

  const handleRequest = async () => {
    setError(null);
    setRequesting(true);
    try {
      const result = await storeApi.requestOtp({ email, purpose: "login" });
      setDevCode(result.devCode);
      setRequested(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send code.");
    } finally {
      setRequesting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md px-4 pb-32 pt-24 sm:px-6 md:pt-32">
      <div className="border border-border bg-white p-6 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-widest text-text-muted">Verify Email</p>
        <h1 className="mt-1 text-2xl font-black uppercase tracking-tight text-foreground">Confirm your email</h1>
        <p className="mt-2 text-sm text-text-muted">
          You must verify your email before placing an order.
        </p>
        {error && <p className="mt-3 border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</p>}
        {!requested ? (
          <div className="mt-6 space-y-3">
            <p className="text-xs text-text-secondary">We will send a 6-digit code to <span className="font-bold">{email}</span>.</p>
            <Button size="lg" className="w-full" isLoading={requesting} onClick={() => void handleRequest()}>
              Send verification code
            </Button>
          </div>
        ) : (
          <div className="mt-6">
            <OtpVerifyForm
              email={email}
              purpose="login"
              initialDevCode={devCode}
              verify={(code) => verifyOtp(email, code, "login")}
              onResend={() => storeApi.requestOtp({ email, purpose: "login" })}
              onVerified={() => undefined}
            />
          </div>
        )}
      </div>
    </div>
  );
}