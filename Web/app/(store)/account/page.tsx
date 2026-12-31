"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { LogOut, MapPin, Package, Plus, Trash2, User, ChevronRight } from "lucide-react";
import { storeApi } from "@/lib/api";
import { formatDateShort, formatINR } from "@/lib/format";
import { useCustomerAuth } from "@/store/auth";
import AuthPanel from "@/components/store/AuthPanel";
import OtpVerifyForm from "@/components/store/OtpVerifyForm";
import type { Address, AddressInput, Order, OrderItem } from "@/types";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { StatusBadge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";

const EMPTY_ADDRESS: AddressInput = {
  fullName: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  pincode: "",
  country: "India",
  type: "home",
  isDefault: false,
};

export default function AccountPage() {
  const { session, hasHydrated, logout, verifyOtp } = useCustomerAuth();
  const [tab, setTab] = useState<"orders" | "addresses" | "profile">("orders");
  const [orders, setOrders] = useState<Array<{ order: Order; items: OrderItem[] }>>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newAddress, setNewAddress] = useState<AddressInput>(EMPTY_ADDRESS);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);
  const [showVerify, setShowVerify] = useState(false);
  const [verifyDevCode, setVerifyDevCode] = useState<string | undefined>(undefined);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!session?.accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const [ordersData, addressesData] = await Promise.all([
        storeApi.getOrders(),
        storeApi.getAddresses(),
      ]);
      setOrders(ordersData);
      setAddresses(addressesData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your account.");
    } finally {
      setLoading(false);
    }
  }, [session?.accessToken]);

  useEffect(() => {
    if (hasHydrated && session?.accessToken) void refresh();
    if (hasHydrated && !session) setLoading(false);
  }, [hasHydrated, session, refresh]);

  if (!hasHydrated) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 pb-32 pt-24 sm:px-6 md:pt-32">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!session) return <AuthPanel />;

  const saveAddress = async (event: React.FormEvent) => {
    event.preventDefault();
    setSavingAddress(true);
    setError(null);
    try {
      const created = await storeApi.createAddress(newAddress);
      setAddresses((prev) => [created, ...prev]);
      setNewAddress(EMPTY_ADDRESS);
      setShowAddressForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save address.");
    } finally {
      setSavingAddress(false);
    }
  };

  const deleteAddress = async (id: string) => {
    try {
      await storeApi.deleteAddress(id);
      setAddresses((prev) => prev.filter((entry) => entry.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete address.");
    }
  };

  const makeDefault = async (address: Address) => {
    try {
      const updated = await storeApi.updateAddress(address.id, { isDefault: true });
      setAddresses((prev) =>
        prev.map((entry) => (entry.id === address.id ? updated : { ...entry, isDefault: false })),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update address.");
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 pb-32 pt-20 sm:px-6 md:pt-28 lg:px-12">
      <div className="mb-6 flex flex-col justify-between gap-3 border-b border-border pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-widest text-text-muted">My Account</p>
          <h1 className="font-display text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
            Hello, {session.user.name}
          </h1>
          <p className="mt-1 text-xs text-text-muted">{session.user.email}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void logout()}>
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </Button>
      </div>

      {!session.user.isVerified && (
        <div className="mb-6 border border-amber-200 bg-amber-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-800">Email not verified</p>
          <p className="mt-1 text-xs text-amber-700">Verify your email to place orders and unlock all features.</p>
          {!showVerify ? (
            <button
              type="button"
              disabled={verifyBusy}
              onClick={async () => {
                setVerifyBusy(true);
                setVerifyError(null);
                try {
                  const result = await storeApi.requestOtp({ email: session.user.email, purpose: "login" });
                  setVerifyDevCode(result.devCode);
                  setShowVerify(true);
                } catch (err) {
                  setVerifyError(err instanceof Error ? err.message : "Could not send code.");
                } finally {
                  setVerifyBusy(false);
                }
              }}
              className="mt-3 cursor-pointer text-xs font-bold uppercase tracking-wider text-amber-900 underline"
            >
              {verifyBusy ? "Sending…" : "Send verification code"}
            </button>
          ) : (
            <div className="mt-3">
              {verifyError && <p className="mb-2 text-xs text-red-600">{verifyError}</p>}
              <OtpVerifyForm
                email={session.user.email}
                purpose="login"
                initialDevCode={verifyDevCode}
                verify={(code) => verifyOtp(session.user.email, code, "login")}
                onResend={() => storeApi.requestOtp({ email: session.user.email, purpose: "login" })}
                onVerified={() => setShowVerify(false)}
                onCancel={() => setShowVerify(false)}
              />
            </div>
          )}
        </div>
      )}

      <div className="mb-6 flex gap-1 border-b border-border">
        {[
          { key: "orders" as const, label: "Orders", icon: Package },
          { key: "addresses" as const, label: "Addresses", icon: MapPin },
          { key: "profile" as const, label: "Profile", icon: User },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex cursor-pointer items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold uppercase tracking-wider transition-colors ${
                tab === item.key ? "border-foreground text-foreground" : "border-transparent text-text-muted hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {item.label}
            </button>
          );
        })}
      </div>

      {error && <p className="mb-4 border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</p>}

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : tab === "orders" ? (
        orders.length === 0 ? (
          <div className="border border-border bg-surface-muted p-10 text-center">
            <p className="text-sm font-semibold text-foreground">No orders yet</p>
            <p className="mt-1 text-xs text-text-muted">Your orders will appear here after checkout.</p>
            <Link href="/store" className="mt-4 inline-block bg-foreground px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-background">
              Shop Now
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map(({ order, items: orderItems }) => (
              <div key={order.id} className="border border-border bg-surface">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-muted px-4 py-3">
                  <div>
                    <p className="text-xs font-black uppercase tracking-wider text-foreground">#{order.orderNumber}</p>
                    <p className="text-[11px] text-text-muted">
                      Placed {formatDateShort(order.createdAt)} · {orderItems.length} item(s)
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={order.orderStatus} />
                    <StatusBadge status={order.paymentStatus} />
                    <span className="text-sm font-black text-foreground">{formatINR(order.totalAmount)}</span>
                  </div>
                </div>
                <div className="divide-y divide-border">
                  {orderItems.map((item) => (
                    <div key={item.id} className="flex items-center gap-3 px-4 py-3">
                      <div className="h-14 w-12 shrink-0 overflow-hidden border border-border bg-surface-muted">
                        {item.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={item.image} alt={item.productName} className="h-full w-full object-cover" />
                        ) : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-foreground">{item.productName}</p>
                        <p className="text-[11px] text-text-muted">
                          {item.colorName} · Size {item.size} · Qty {item.quantity}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-foreground">{formatINR(item.price * item.quantity)}</span>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between border-t border-border px-4 py-2">
                  {order.trackingNumber && (
                    <p className="text-[11px] text-text-muted">
                      Tracking: <span className="font-bold text-foreground">{order.trackingNumber}</span>
                    </p>
                  )}
                  <Link
                    href={`/orders/${order.id}`}
                    className="ml-auto inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-foreground hover:text-accent"
                  >
                    Track Order <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )
      ) : tab === "addresses" ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setShowAddressForm((value) => !value)}>
              <Plus className="h-3.5 w-3.5" /> Add Address
            </Button>
          </div>
          {showAddressForm && (
            <form onSubmit={saveAddress} className="space-y-4 border border-border bg-surface p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input id="addr-name" label="Full Name" required value={newAddress.fullName} onChange={(e) => setNewAddress({ ...newAddress, fullName: e.target.value })} />
                <Input id="addr-phone" label="Phone" required value={newAddress.phone} onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })} />
              </div>
              <Input id="addr-line1" label="Address Line 1" required value={newAddress.addressLine1} onChange={(e) => setNewAddress({ ...newAddress, addressLine1: e.target.value })} />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Input id="addr-city" label="City" required value={newAddress.city} onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })} />
                <Input id="addr-state" label="State" required value={newAddress.state} onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })} />
                <Input id="addr-pincode" label="Pincode" required value={newAddress.pincode} onChange={(e) => setNewAddress({ ...newAddress, pincode: e.target.value.replace(/\D/g, "").slice(0, 6) })} />
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-text-secondary">
                <input type="checkbox" checked={newAddress.isDefault} onChange={(e) => setNewAddress({ ...newAddress, isDefault: e.target.checked })} />
                Set as default address
              </label>
              <div className="flex gap-2">
                <Button type="submit" size="sm" isLoading={savingAddress}>Save Address</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setShowAddressForm(false)}>Cancel</Button>
              </div>
            </form>
          )}
          {addresses.length === 0 ? (
            <div className="border border-border bg-surface-muted p-8 text-center text-sm text-text-muted">No saved addresses yet.</div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {addresses.map((address) => (
                <div key={address.id} className="border border-border bg-surface p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-black uppercase tracking-wider text-foreground">
                        {address.fullName} {address.isDefault && <span className="ml-1 bg-foreground px-1.5 py-0.5 text-[9px] text-background">Default</span>}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                        {address.addressLine1}{address.addressLine2 ? `, ${address.addressLine2}` : ""}<br />
                        {address.city}, {address.state} — {address.pincode}<br />
                        {address.country} · {address.phone}
                      </p>
                    </div>
                    <button type="button" aria-label="Delete address" onClick={() => void deleteAddress(address.id)} className="cursor-pointer text-text-muted hover:text-accent-sale">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  {!address.isDefault && (
                    <button type="button" onClick={() => void makeDefault(address)} className="mt-3 cursor-pointer text-xs font-semibold text-accent hover:underline">
                      Set as default
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="border border-border bg-surface p-5">
          <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-foreground">Profile</h2>
          <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <div>
              <dt className="font-bold uppercase tracking-wider text-text-muted">Name</dt>
              <dd className="mt-1 text-foreground">{session.user.name}</dd>
            </div>
            <div>
              <dt className="font-bold uppercase tracking-wider text-text-muted">Email</dt>
              <dd className="mt-1 text-foreground">{session.user.email}</dd>
            </div>
            <div>
              <dt className="font-bold uppercase tracking-wider text-text-muted">Phone</dt>
              <dd className="mt-1 text-foreground">{session.user.phone || "—"}</dd>
            </div>
            <div>
              <dt className="font-bold uppercase tracking-wider text-text-muted">Verified</dt>
              <dd className="mt-1 text-foreground">{session.user.isVerified ? "Yes" : "No"}</dd>
            </div>
          </dl>
        </div>
      )}
    </div>
  );
}
