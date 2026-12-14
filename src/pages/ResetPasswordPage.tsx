import * as React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, Eye, EyeOff, Link2Off, Lock } from "lucide-react";
import { GENERATED_ASSETS } from "@/mocks/assets";
import { resetPassword } from "@/services/api";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";

/** Mirrors server/src/auth/passwords.ts MIN_PASSWORD_LENGTH. */
const MIN_PASSWORD_LENGTH = 10;

const resetSchema = z
  .object({
    newPassword: z
      .string()
      .min(
        MIN_PASSWORD_LENGTH,
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters`
      ),
    confirmPassword: z.string().min(1, "Re-enter your new password"),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

type ResetFormValues = z.infer<typeof resetSchema>;

type Status = "form" | "success";

/**
 * Reached from the password reset email. Public by design (the operator is
 * signed out and has no session), so it must not sit behind ProtectedRoute.
 * The token is read only from the URL; the server decides whether it is still
 * valid, unused and unexpired.
 */
export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";

  const [status, setStatus] = React.useState<Status>("form");
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [showPassword, setShowPassword] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetFormValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: {
      newPassword: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (values: ResetFormValues) => {
    setServerError(null);
    try {
      await resetPassword(token, values.newPassword);
      setStatus("success");
    } catch (err) {
      // Surfaces the server's own wording, e.g. an expired or already used
      // link: "This password reset link is invalid or has expired."
      setServerError(
        err instanceof Error ? err.message : "Unable to reset your password."
      );
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Left Brand Showcase */}
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#111118] p-10 text-white">
        <img
          src={GENERATED_ASSETS.loginHero}
          alt="StrideStyle streetwear editorial campaign"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#111118] via-[#111118]/45 to-[#111118]/75" />

        <div className="relative z-10 flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-[#4F46E5] text-white font-display font-bold text-base">
            S
          </span>
          <span className="font-display text-xl font-bold tracking-tight">
            StrideStyle
          </span>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight text-balance">
            Built for Indian streetwear operations at scale.
          </h1>
          <p className="text-sm text-zinc-300 leading-relaxed">
            Manage seasonal drops, color variants, multi-city fulfillment across India,
            and live inventory from a single command console.
          </p>
        </div>
      </div>

      {/* Right Auth Form */}
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16 bg-[var(--bg-surface)]">
        <div className="mx-auto w-full max-w-[380px]">
          <div className="flex lg:hidden items-center gap-2.5 mb-8">
            <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#4F46E5] text-white font-display font-bold text-sm">
              S
            </span>
            <span className="font-display text-lg font-bold tracking-tight">
              StrideStyle Admin
            </span>
          </div>

          {!token ? (
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight">
                Invalid reset link
              </h2>
              <div className="mt-6 rounded-[10px] border border-red-200 bg-red-50 p-4 dark:border-red-900/60 dark:bg-red-950/40">
                <div className="flex items-start gap-2.5">
                  <Link2Off className="h-4 w-4 text-red-600 dark:text-red-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-red-900 dark:text-red-200">
                      This link is missing its token
                    </p>
                    <p className="mt-1 text-xs text-red-700 dark:text-red-300">
                      Open the link from your reset email in full, or request a new
                      one from the sign-in page.
                    </p>
                  </div>
                </div>
              </div>
              <Link to="/login" className="block mt-5">
                <Button variant="outline" className="w-full h-10">
                  Back to Sign In
                </Button>
              </Link>
            </div>
          ) : status === "success" ? (
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight">
                Password updated
              </h2>
              <div className="mt-6 rounded-[10px] border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/40">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                      Your password has been reset
                    </p>
                    <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">
                      Every other session was signed out. Use your new password to sign
                      in again.
                    </p>
                  </div>
                </div>
              </div>
              <Link to="/login" className="block mt-4">
                <Button className="w-full h-10">Sign In</Button>
              </Link>
            </div>
          ) : (
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight">
                Set a new password
              </h2>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                Choose a password of at least {MIN_PASSWORD_LENGTH} characters.
              </p>

              <form onSubmit={handleSubmit(onSubmit)} className="mt-7 space-y-4" noValidate>
                {serverError && (
                  <div
                    role="alert"
                    className="rounded-[8px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                  >
                    {serverError}
                  </div>
                )}

                <div>
                  <Label htmlFor="new-password" required>
                    New Password
                  </Label>
                  <Input
                    id="new-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    leftIcon={<Lock className="h-4 w-4" />}
                    placeholder="At least 10 characters"
                    error={errors.newPassword?.message}
                    rightElement={
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer p-1"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    }
                    {...register("newPassword")}
                  />
                </div>

                <div>
                  <Label htmlFor="confirm-password" required>
                    Confirm New Password
                  </Label>
                  <Input
                    id="confirm-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    leftIcon={<Lock className="h-4 w-4" />}
                    placeholder="Re-enter your new password"
                    error={errors.confirmPassword?.message}
                    {...register("confirmPassword")}
                  />
                </div>

                <Button type="submit" className="w-full h-10 mt-2" isLoading={isSubmitting}>
                  Update Password
                </Button>
              </form>

              <Link
                to="/login"
                className="mt-5 block text-center text-xs font-medium text-[#4F46E5] hover:underline"
              >
                Back to sign in
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
