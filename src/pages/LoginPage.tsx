import * as React from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import { GENERATED_ASSETS } from "@/mocks/assets";
import { loginAdmin, requestPasswordReset } from "@/services/api";
import { useAppStore } from "@/store/useAppStore";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";
import { Checkbox } from "@/components/ui/Checkbox";

const loginSchema = z.object({
  email: z.string().email("Enter a valid work email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const { auth, setAuthSession } = useAppStore();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname || "/";

  const [showPassword, setShowPassword] = React.useState(false);
  const [rememberMe, setRememberMe] = React.useState(true);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [mode, setMode] = React.useState<"login" | "forgot">("login");

  // Forgot password state
  const [forgotEmail, setForgotEmail] = React.useState("admin@stridestyle.com");
  const [forgotLoading, setForgotLoading] = React.useState(false);
  const [forgotSent, setForgotSent] = React.useState(false);
  const [forgotError, setForgotError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "admin@stridestyle.com",
      password: "",
    },
  });

  if (auth.isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const admin = await loginAdmin(values.email, values.password);
      setAuthSession(admin, rememberMe);
      toast.success(`Welcome back, ${admin.name}`);
      navigate(from, { replace: true });
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "Unable to sign in. Please try again."
      );
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    setForgotLoading(true);
    try {
      await requestPasswordReset(forgotEmail);
      setForgotSent(true);
    } catch (err) {
      setForgotError(
        err instanceof Error ? err.message : "Failed to send reset link."
      );
    } finally {
      setForgotLoading(false);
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

          {mode === "login" ? (
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight">
                Sign in to StrideStyle
              </h2>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                Enter your store administrator credentials to continue.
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
                  <Label htmlFor="email" required>
                    Work Email
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    leftIcon={<Mail className="h-4 w-4" />}
                    placeholder="admin@stridestyle.com"
                    error={errors.email?.message}
                    {...register("email")}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <Label htmlFor="password" required className="mb-0">
                      Password
                    </Label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode("forgot");
                        setForgotSent(false);
                        setForgotError(null);
                      }}
                      className="text-xs font-medium text-[#4F46E5] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    leftIcon={<Lock className="h-4 w-4" />}
                    placeholder="Enter your password"
                    error={errors.password?.message}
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
                    {...register("password")}
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
                    <Checkbox
                      checked={rememberMe}
                      onChange={setRememberMe}
                      ariaLabel="Remember me"
                    />
                    <span>Remember me for 30 days</span>
                  </label>
                </div>

                <Button
                  type="submit"
                  className="w-full h-10 mt-2"
                  isLoading={isSubmitting}
                >
                  Sign In
                </Button>
              </form>

              <div className="mt-6 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-muted)]/60 p-3.5 text-xs text-[var(--text-secondary)]">
                <p className="font-medium text-[var(--text-primary)]">
                  Demo Administrator Credentials
                </p>
                <p className="mt-1 font-mono text-[11px]">
                  Email: admin@stridestyle.com · Password: admin123
                </p>
              </div>
            </div>
          ) : (
            <div>
              <button
                type="button"
                onClick={() => setMode("login")}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] mb-5 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to sign in
              </button>

              <h2 className="font-display text-2xl font-semibold tracking-tight">
                Reset password
              </h2>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                Enter your administrator email and we will send recovery instructions.
              </p>

              {forgotSent ? (
                <div className="mt-6 rounded-[10px] border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/40">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                        Reset link dispatched
                      </p>
                      <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">
                        Check <span className="font-medium">{forgotEmail}</span> for your password reset link.
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-4 w-full"
                    onClick={() => setMode("login")}
                  >
                    Return to Sign In
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleForgotSubmit} className="mt-6 space-y-4">
                  {forgotError && (
                    <div className="rounded-[8px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                      {forgotError}
                    </div>
                  )}
                  <div>
                    <Label htmlFor="forgot-email" required>
                      Administrator Email
                    </Label>
                    <Input
                      id="forgot-email"
                      type="email"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      leftIcon={<Mail className="h-4 w-4" />}
                      required
                    />
                  </div>
                  <Button type="submit" className="w-full h-10" isLoading={forgotLoading}>
                    Send Reset Link
                  </Button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
