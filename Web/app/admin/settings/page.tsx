"use client";

import { useCallback, useEffect, useState } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "@/lib/api";
import type { StoreSettings } from "@/types";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";

function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 border border-zinc-200 p-3">
      <span>
        <span className="block text-xs font-semibold text-zinc-950">{label}</span>
        {description && <span className="mt-0.5 block text-[11px] text-zinc-500">{description}</span>}
      </span>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="mt-0.5 h-4 w-4 accent-zinc-950" />
    </label>
  );
}

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSettings(await adminApi.getSettings());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const update = <K extends keyof StoreSettings>(key: K, value: StoreSettings[K]) =>
    setSettings((prev) => (prev ? { ...prev, [key]: value } : prev));

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      const saved = await adminApi.updateSettings(settings);
      setSettings(saved);
      toast.success("Settings saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (error || !settings) {
    return (
      <div className="border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        <p>{error ?? "Settings unavailable."}</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>Retry</Button>
      </div>
    );
  }

  return (
    <form onSubmit={save} className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">Configuration</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-zinc-950">Settings</h1>
          <p className="mt-1 text-xs text-zinc-500">Store identity, shipping rules, payment options and stock alerts.</p>
        </div>
        <Button type="submit" size="sm" isLoading={saving}><Save className="h-3.5 w-3.5" /> Save Settings</Button>
      </div>

      <Card>
        <CardHeader><CardTitle>Store Identity</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Input label="Store Name" value={settings.storeName} onChange={(e) => update("storeName", e.target.value)} />
          <Input label="Tagline" value={settings.storeTagline} onChange={(e) => update("storeTagline", e.target.value)} />
          <Input label="Logo URL" value={settings.logoUrl} onChange={(e) => update("logoUrl", e.target.value)} />
          <Input label="GST Number" value={settings.gstNumber} onChange={(e) => update("gstNumber", e.target.value)} />
          <Input label="Contact Email" type="email" value={settings.contactEmail} onChange={(e) => update("contactEmail", e.target.value)} />
          <Input label="Contact Phone" value={settings.contactPhone} onChange={(e) => update("contactPhone", e.target.value)} />
          <div className="md:col-span-2">
            <Input label="Address" value={settings.address} onChange={(e) => update("address", e.target.value)} />
          </div>
          <Input label="City" value={settings.city} onChange={(e) => update("city", e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="State" value={settings.state} onChange={(e) => update("state", e.target.value)} />
            <Input label="Pincode" value={settings.pincode} onChange={(e) => update("pincode", e.target.value)} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Shipping & Inventory</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Input type="number" min={0} label="Free Delivery Threshold (₹)" value={settings.freeDeliveryThreshold} onChange={(e) => update("freeDeliveryThreshold", Number(e.target.value) || 0)} />
          <Input type="number" min={0} label="Flat Shipping Fee (₹)" value={settings.flatShippingFee} onChange={(e) => update("flatShippingFee", Number(e.target.value) || 0)} />
          <Input label="Estimated Delivery" value={settings.estimatedDeliveryDays} onChange={(e) => update("estimatedDeliveryDays", e.target.value)} placeholder="3-5 days" />
          <Input type="number" min={0} label="Low Stock Threshold" value={settings.lowStockThreshold} onChange={(e) => update("lowStockThreshold", Number(e.target.value) || 0)} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Payment Methods</CardTitle></CardHeader>
          <CardContent className="space-y-2.5">
            <Toggle label="Cash on Delivery" checked={settings.enableCOD} onChange={(value) => update("enableCOD", value)} />
            <Toggle label="UPI" checked={settings.enableUPI} onChange={(value) => update("enableUPI", value)} />
            <Toggle label="Cards" checked={settings.enableCard} onChange={(value) => update("enableCard", value)} />
            <Toggle label="Net Banking" checked={settings.enableNetBanking} onChange={(value) => update("enableNetBanking", value)} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Notifications</CardTitle></CardHeader>
          <CardContent className="space-y-2.5">
            <Toggle label="Email on new order" checked={settings.emailOnNewOrder} onChange={(value) => update("emailOnNewOrder", value)} />
            <Toggle label="Email on low stock" checked={settings.emailOnLowStock} onChange={(value) => update("emailOnLowStock", value)} />
            <Toggle label="Daily summary email" checked={settings.dailySummaryEmail} onChange={(value) => update("dailySummaryEmail", value)} />
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-end pb-6">
        <Button type="submit" isLoading={saving}><Save className="h-3.5 w-3.5" /> Save Settings</Button>
      </div>
    </form>
  );
}
