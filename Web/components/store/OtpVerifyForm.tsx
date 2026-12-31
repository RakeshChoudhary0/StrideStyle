"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { storeApi } from "@/lib/api";
import type { OtpRequestResponse } from "@/lib/api/storeApi";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

interface OtpVerifyFormProps {
  email: string;
  purpose: "signup" | "login";
  initialDevCode?: string;
  verify: (code: string) => Promise<void>;
  onResend?: () => Promise<OtpRequestResponse>;
  onVerified: () => void;
  onCancel?: () => void;
}

export default function OtpVerifyForm({
  email,
  purpose,
  initialDevCode,
  verify,
  onResend,
  onVerified,
  onCancel,
}: OtpVerifyFormProps) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [devCode, setDevCode] = useState<string | undefined>(initialDevCode);
  const [resendAfter, setResendAfter] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startCooldown = useCallback((seconds: number) => {
    if (timerRef.current) clearInterval(timerRef.current);
    setResendAfter(seconds);
    timerRef.current = setInterval(() => {
      setResendAfter((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          timerRef.current = null;
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit code.");
      return;
    }
    setBusy(true);
    try {
      await verify(code);
      onVerified();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setError(null);
    setBusy(true);
    try {
      const resend = onResend ?? (() => storeApi.requestOtp({ email, purpose }));
      const result = await resend();
      setDevCode(result.devCode);
      startCooldown(result.resendAfterSeconds || 60);
    } catch (err) {
      const apiErr = err as { code?: string; message?: string; details?: unknown };
      if (apiErr?.code === "OTP_COOLDOWN" && apiErr.details && typeof apiErr.details === "object") {
        const retryAfter = (apiErr.details as { retryAfter?: number }).retryAfter;
        if (retryAfter) startCooldown(retryAfter);
      }
      setError(err instanceof Error ? err.message : "Could not resend code.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-xs text-text-muted">
        We sent a 6-digit code to <span className="font-bold text-foreground">{email}</span>. It expires in 10 minutes.
      </p>
      {devCode && (
        <div className="border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          Dev code: <span className="font-mono font-bold tracking-widest">{devCode}</span>
        </div>
      )}
      <form onSubmit={handleVerify} className="space-y-3">
        <Input
          id="otp-code"
          label="Verification Code"
          inputMode="numeric"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder="123456"
          autoComplete="one-time-code"
        />
        {error && <p className="border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</p>}
        <Button type="submit" size="lg" className="w-full" isLoading={busy}>
          Verify
        </Button>
      </form>
      <div className="flex items-center justify-between text-xs">
        <button
          type="button"
          onClick={() => void handleResend()}
          disabled={busy || resendAfter > 0}
          className="cursor-pointer font-semibold text-indigo-600 hover:underline disabled:cursor-not-allowed disabled:text-text-muted disabled:no-underline"
        >
          {resendAfter > 0 ? `Resend in ${resendAfter}s` : "Resend code"}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer text-text-muted hover:text-foreground"
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}