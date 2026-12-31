"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { adminApi, storeApi } from "@/lib/api";
import type { SignupResponse } from "@/lib/api/storeApi";
import { ADMIN_PROFILE_KEY, ADMIN_TOKEN_KEY, CUSTOMER_SESSION_KEY } from "@/lib/api/client";
import type { AdminUser, CustomerSession } from "@/types";

interface CustomerAuthState {
  session: CustomerSession | null;
  hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  setSession: (session: CustomerSession | null) => void;
  login: (email: string, password: string) => Promise<void>;
  signup: (input: { name: string; email: string; phone: string; password: string }) => Promise<SignupResponse>;
  verifyOtp: (email: string, code: string, purpose: "signup" | "login") => Promise<void>;
  logout: () => Promise<void>;
}

export const useCustomerAuth = create<CustomerAuthState>()(
  persist(
    (set) => ({
      session: null,
      hasHydrated: false,
      setHasHydrated: (value) => set({ hasHydrated: value }),
      setSession: (session) => set({ session }),
      login: async (email, password) => {
        const session = await storeApi.login({ email, password });
        if (!session.accessToken) {
          throw new Error("Sign in succeeded but no session token was returned. Please try again.");
        }
        set({ session });
      },
      signup: async (input) => {
        const result = await storeApi.signup(input);
        if (result.session?.accessToken) set({ session: result.session });
        return result;
      },
      verifyOtp: async (email, code, purpose) => {
        const session = await storeApi.verifyOtp({ email, code, purpose });
        if (!session.accessToken) {
          throw new Error("Verification succeeded but no session token was returned. Please sign in.");
        }
        set({ session });
      },
      logout: async () => {
        try {
          await storeApi.logout();
        } catch {
          // Local sign-out still wins.
        }
        set({ session: null });
        try {
          localStorage.removeItem(CUSTOMER_SESSION_KEY);
        } catch {
          // Ignore storage failures.
        }
      },
    }),
    {
      name: CUSTOMER_SESSION_KEY,
      partialize: (state) => ({ session: state.session }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);

interface AdminAuthState {
  admin: AdminUser | null;
  hydrated: boolean;
  loading: boolean;
  setHydrated: (value: boolean) => void;
  setAdmin: (admin: AdminUser | null) => void;
  initialize: () => Promise<void>;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<AdminUser>;
  logout: () => Promise<void>;
}

export const useAdminAuth = create<AdminAuthState>()((set) => ({
  admin: null,
  hydrated: false,
  loading: true,
  setHydrated: (value) => set({ hydrated: value }),
  setAdmin: (admin) => set({ admin }),
  initialize: async () => {
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem(ADMIN_TOKEN_KEY) : null;
      if (!token) {
        set({ admin: null, loading: false, hydrated: true });
        return;
      }
      const { admin } = await adminApi.me();
      set({ admin, loading: false, hydrated: true });
    } catch {
      try {
        localStorage.removeItem(ADMIN_TOKEN_KEY);
        localStorage.removeItem(ADMIN_PROFILE_KEY);
      } catch {
        // Ignore.
      }
      set({ admin: null, loading: false, hydrated: true });
    }
  },
  login: async (email, password, rememberMe = false) => {
    const result = await adminApi.login(email, password, rememberMe);
    if (typeof window !== "undefined") {
      localStorage.setItem(ADMIN_TOKEN_KEY, result.token);
      localStorage.setItem(ADMIN_PROFILE_KEY, JSON.stringify(result.admin));
    }
    set({ admin: result.admin, loading: false, hydrated: true });
    return result.admin;
  },
  logout: async () => {
    try {
      await adminApi.logout();
    } catch {
      // Local sign-out still wins.
    }
    try {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
      localStorage.removeItem(ADMIN_PROFILE_KEY);
    } catch {
      // Ignore.
    }
    set({ admin: null, loading: false, hydrated: true });
  },
}));
