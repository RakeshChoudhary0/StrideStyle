import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Moon, Sun, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import {
  changePassword,
  getSettings,
  updateAdminProfile,
  updateSettings,
} from "@/services/api";
import { useAppStore } from "@/store/useAppStore";
import type { StoreSettings } from "@/types";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input, Label } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { SafeImage } from "@/components/ui/SafeImage";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { Switch } from "@/components/ui/Switch";
import { Tabs } from "@/components/ui/Tabs";

type SettingsTab =
  | "store"
  | "shipping"
  | "payments"
  | "notifications"
  | "profile"
  | "appearance";

export const SettingsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get("tab") as SettingsTab) || "store";
  const [activeTab, setActiveTab] = React.useState<SettingsTab>(initialTab);
  const queryClient = useQueryClient();
  const { auth, updateAdminUser, theme, setTheme } = useAppStore();

  const { data: settingsData, isLoading } = useQuery({
    queryKey: ["settings"],
    queryFn: getSettings,
  });

  const [form, setForm] = React.useState<StoreSettings | null>(null);
  const [adminName, setAdminName] = React.useState(auth.admin?.name ?? "Aarav Mehta");
  const [adminEmail, setAdminEmail] = React.useState(
    auth.admin?.email ?? "admin@stridestyle.com"
  );
  const [currentPw, setCurrentPw] = React.useState("");
  const [newPw, setNewPw] = React.useState("");
  const [confirmPw, setConfirmPw] = React.useState("");

  React.useEffect(() => {
    if (settingsData) setForm(settingsData);
  }, [settingsData]);

  React.useEffect(() => {
    const paramTab = searchParams.get("tab") as SettingsTab | null;
    if (paramTab) setActiveTab(paramTab);
  }, [searchParams]);

  const saveSettingsMutation = useMutation({
    mutationFn: (payload: Partial<StoreSettings>) => updateSettings(payload),
    onSuccess: (updated) => {
      setForm(updated);
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      toast.success("Store settings saved");
    },
  });

  const saveProfileMutation = useMutation({
    mutationFn: () => updateAdminProfile({ name: adminName, email: adminEmail }),
    onSuccess: (updatedAdmin) => {
      updateAdminUser(updatedAdmin);
      toast.success("Administrator profile updated");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Unable to update profile."
      );
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: () => changePassword(currentPw, newPw),
    onSuccess: () => {
      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");
      toast.success("Password updated successfully");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Unable to change password."
      );
    },
  });

  const handleTabChange = (val: string) => {
    const next = val as SettingsTab;
    setActiveTab(next);
    setSearchParams({ tab: next });
  };

  const handlePasswordChange = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPw.length < 10) {
      toast.error("New password must be at least 10 characters");
      return;
    }
    if (newPw !== confirmPw) {
      toast.error("Passwords do not match");
      return;
    }
    changePasswordMutation.mutate();
  };

  if (isLoading || !form) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Configure StrideStyle storefront profile, Indian shipping rules, payment gateways, and preferences."
      />

      <Tabs
        value={activeTab}
        onChange={handleTabChange}
        items={[
          { value: "store", label: "Store Profile" },
          { value: "shipping", label: "Shipping" },
          { value: "payments", label: "Payments" },
          { value: "notifications", label: "Notifications" },
          { value: "profile", label: "Admin Profile" },
          { value: "appearance", label: "Appearance" },
        ]}
      />

      {activeTab === "store" && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Store Profile</CardTitle>
              <CardDescription>Public brand identity and registered Indian address.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-5 max-w-2xl">
            <div className="flex items-center gap-4">
              {form.logoUrl ? (
                <SafeImage
                  src={form.logoUrl}
                  alt="Store logo"
                  className="h-16 w-16 rounded-[10px]"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-[10px] bg-[#111118] text-white font-display text-xl font-bold">
                  S
                </div>
              )}
              <label className="inline-flex items-center gap-2 rounded-[8px] border border-[var(--border-subtle)] px-3 py-2 text-xs font-medium hover:bg-[var(--bg-muted)] cursor-pointer">
                <UploadCloud className="h-4 w-4" />
                <span>Upload Store Logo</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setForm({ ...form, logoUrl: URL.createObjectURL(file) });
                    }
                  }}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Store Name</Label>
                <Input
                  value={form.storeName}
                  onChange={(e) => setForm({ ...form, storeName: e.target.value })}
                />
              </div>
              <div>
                <Label>GSTIN</Label>
                <Input
                  className="font-mono"
                  value={form.gstNumber}
                  onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
                />
              </div>
              <div>
                <Label>Support Email</Label>
                <Input
                  type="email"
                  value={form.contactEmail}
                  onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                />
              </div>
              <div>
                <Label>Contact Phone</Label>
                <Input
                  value={form.contactPhone}
                  onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                />
              </div>
            </div>

            <div>
              <Label>Registered Address</Label>
              <Input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <Label>City</Label>
                <Input
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </div>
              <div>
                <Label>State</Label>
                <Input
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                />
              </div>
              <div>
                <Label>Pincode</Label>
                <Input
                  className="font-mono"
                  value={form.pincode}
                  onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                />
              </div>
            </div>

            <div className="pt-2">
              <Button
                isLoading={saveSettingsMutation.isPending}
                onClick={() => saveSettingsMutation.mutate(form)}
              >
                Save Store Profile
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === "shipping" && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Shipping &amp; Delivery Rules</CardTitle>
              <CardDescription>Configure domestic courier rates across India.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 max-w-xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Free Delivery Threshold (₹)</Label>
                <Input
                  type="number"
                  className="tabular-nums"
                  value={form.freeDeliveryThreshold}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      freeDeliveryThreshold: Number(e.target.value) || 0,
                    })
                  }
                />
              </div>
              <div>
                <Label>Flat Shipping Rate (₹)</Label>
                <Input
                  type="number"
                  className="tabular-nums"
                  value={form.flatShippingFee}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      flatShippingFee: Number(e.target.value) || 0,
                    })
                  }
                />
              </div>
            </div>
            <div>
              <Label>Estimated Delivery Window</Label>
              <Input
                value={form.estimatedDeliveryDays}
                onChange={(e) =>
                  setForm({ ...form, estimatedDeliveryDays: e.target.value })
                }
              />
            </div>
            <div className="pt-2">
              <Button
                isLoading={saveSettingsMutation.isPending}
                onClick={() => saveSettingsMutation.mutate(form)}
              >
                Save Shipping Rules
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === "payments" && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Payment Methods</CardTitle>
              <CardDescription>Enable or pause checkout payment options for shoppers.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 max-w-xl">
            {(
              [
                { key: "enableUPI", title: "UPI (GPay, PhonePe, Paytm)", desc: "Instant zero-fee UPI QR & intent payments" },
                { key: "enableCard", title: "Credit & Debit Cards", desc: "Visa, Mastercard, RuPay via Razorpay" },
                { key: "enableCOD", title: "Cash on Delivery (COD)", desc: "Pay cash or UPI on doorstep delivery" },
                { key: "enableNetBanking", title: "NetBanking", desc: "All major Indian retail banks" },
              ] as const
            ).map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-4 rounded-[10px] border border-[var(--border-subtle)] p-4"
              >
                <div>
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="text-xs text-[var(--text-muted)]">{item.desc}</p>
                </div>
                <Switch
                  checked={form[item.key]}
                  ariaLabel={item.title}
                  onCheckedChange={(val) =>
                    setForm({ ...form, [item.key]: val })
                  }
                />
              </div>
            ))}
            <Button
              isLoading={saveSettingsMutation.isPending}
              onClick={() => saveSettingsMutation.mutate(form)}
            >
              Save Payment Settings
            </Button>
          </CardContent>
        </Card>
      )}

      {activeTab === "notifications" && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Alert &amp; Email Preferences</CardTitle>
              <CardDescription>Control inventory thresholds and order email alerts.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 max-w-xl">
            <div className="max-w-xs">
              <Label>Low Stock Alert Threshold (Units)</Label>
              <Input
                type="number"
                min={1}
                className="tabular-nums"
                value={form.lowStockThreshold}
                onChange={(e) =>
                  setForm({
                    ...form,
                    lowStockThreshold: Math.max(1, Number(e.target.value) || 5),
                  })
                }
              />
            </div>

            {(
              [
                { key: "emailOnNewOrder", title: "New Order Email Alerts", desc: "Notify operations team when a new order is placed" },
                { key: "emailOnLowStock", title: "Low Stock Email Alerts", desc: "Alert merchandisers when SKU count drops below threshold" },
                { key: "dailySummaryEmail", title: "Daily Revenue Digest", desc: "Receive a daily 9:00 PM IST summary of orders and GMV" },
              ] as const
            ).map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-4 rounded-[10px] border border-[var(--border-subtle)] p-4"
              >
                <div>
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="text-xs text-[var(--text-muted)]">{item.desc}</p>
                </div>
                <Switch
                  checked={form[item.key]}
                  ariaLabel={item.title}
                  onCheckedChange={(val) =>
                    setForm({ ...form, [item.key]: val })
                  }
                />
              </div>
            ))}

            <Button
              isLoading={saveSettingsMutation.isPending}
              onClick={() => saveSettingsMutation.mutate(form)}
            >
              Save Notification Preferences
            </Button>
          </CardContent>
        </Card>
      )}

      {activeTab === "profile" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Administrator Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Full Name</Label>
                <Input
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                />
              </div>
              <div>
                <Label>Work Email</Label>
                <Input
                  type="email"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                />
              </div>
              <Button
                isLoading={saveProfileMutation.isPending}
                onClick={() => saveProfileMutation.mutate()}
              >
                Update Profile
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Change Password</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordChange} className="space-y-4">
                <div>
                  <Label>Current Password</Label>
                  <Input
                    type="password"
                    value={currentPw}
                    onChange={(e) => setCurrentPw(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label>New Password</Label>
                  <Input
                    type="password"
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    minLength={10}
                    required
                  />
                </div>
                <div>
                  <Label>Confirm New Password</Label>
                  <Input
                    type="password"
                    value={confirmPw}
                    onChange={(e) => setConfirmPw(e.target.value)}
                    required
                  />
                </div>
                <Button
                  type="submit"
                  variant="outline"
                  isLoading={changePasswordMutation.isPending}
                >
                  Update Password
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "appearance" && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Appearance &amp; Theme</CardTitle>
              <CardDescription>Choose between clean light workspace or near-black dark mode.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
            <button
              type="button"
              onClick={() => setTheme("light")}
              className={`rounded-[12px] border p-4 text-left transition-all cursor-pointer ${
                theme === "light"
                  ? "border-[#4F46E5] ring-2 ring-[#4F46E5]/20"
                  : "border-[var(--border-subtle)] hover:bg-[var(--bg-muted)]"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <Sun className="h-5 w-5 text-amber-500" />
                {theme === "light" && (
                  <span className="text-[11px] font-semibold text-[#4F46E5]">Active</span>
                )}
              </div>
              <p className="text-sm font-semibold">Light Mode</p>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Off-white canvas with crisp white surface cards.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setTheme("dark")}
              className={`rounded-[12px] border p-4 text-left transition-all cursor-pointer ${
                theme === "dark"
                  ? "border-[#6366F1] ring-2 ring-[#6366F1]/25"
                  : "border-[var(--border-subtle)] hover:bg-[var(--bg-muted)]"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <Moon className="h-5 w-5 text-indigo-400" />
                {theme === "dark" && (
                  <span className="text-[11px] font-semibold text-indigo-400">Active</span>
                )}
              </div>
              <p className="text-sm font-semibold">Dark Mode</p>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Near-black canvas tuned for low-light operations.
              </p>
            </button>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
