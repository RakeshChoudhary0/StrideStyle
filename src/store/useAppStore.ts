import { create } from "zustand";
import type { AdminUser } from "@/types";
import { getMe, logoutAdmin } from "@/services/api";
import { setUnauthorizedHandler } from "@/services/http";

type ThemeMode = "light" | "dark";

interface AuthState {
  isAuthenticated: boolean;
  /** True until the initial GET /auth/me round-trip settles. */
  isLoading: boolean;
  admin: AdminUser | null;
}

interface AppState {
  theme: ThemeMode;
  sidebarCollapsed: boolean;
  mobileMenuOpen: boolean;
  commandPaletteOpen: boolean;
  auth: AuthState;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  toggleSidebar: () => void;
  setMobileMenuOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setAuthSession: (admin: AdminUser) => void;
  updateAdminUser: (admin: AdminUser) => void;
  initializeAuth: () => Promise<void>;
  clearAuth: () => void;
  logout: () => Promise<void>;
}

const THEME_KEY = "stridestyle_theme";

/**
 * Older builds trusted a locally-stored admin object. Auth now lives entirely
 * in the httpOnly session cookie, so the key is only removed, never read.
 */
const LEGACY_AUTH_KEY = "stridestyle_auth";

function emptyAuth(isLoading = false): AuthState {
  return { isAuthenticated: false, isLoading, admin: null };
}

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // ignore storage failures
  }
  return "light";
}

function applyThemeClass(theme: ThemeMode) {
  if (typeof document === "undefined") return;
  if (theme === "dark") {
    document.documentElement.classList.add("dark");
  } else {
    document.documentElement.classList.remove("dark");
  }
}

/** Drops the trusted-admin blob written by pre-Task-5 builds. */
function clearLegacyAuthStorage() {
  try {
    localStorage.removeItem(LEGACY_AUTH_KEY);
  } catch {
    // ignore storage failures
  }
  try {
    sessionStorage.removeItem(LEGACY_AUTH_KEY);
  } catch {
    // ignore storage failures
  }
}

const initialTheme = getInitialTheme();
applyThemeClass(initialTheme);
clearLegacyAuthStorage();

let authHydrationStarted = false;

export const useAppStore = create<AppState>((set) => ({
  theme: initialTheme,
  sidebarCollapsed: false,
  mobileMenuOpen: false,
  commandPaletteOpen: false,
  auth: emptyAuth(true),

  toggleTheme: () =>
    set((state) => {
      const next: ThemeMode = state.theme === "light" ? "dark" : "light";
      applyThemeClass(next);
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        // ignore
      }
      return { theme: next };
    }),

  setTheme: (theme) =>
    set(() => {
      applyThemeClass(theme);
      try {
        localStorage.setItem(THEME_KEY, theme);
      } catch {
        // ignore
      }
      return { theme };
    }),

  toggleSidebar: () =>
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),

  setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),

  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),

  /**
   * The session cookie is the only auth token. `rememberMe` is forwarded to the
   * API at login time; nothing auth-related is written to browser storage.
   */
  setAuthSession: (admin) =>
    set(() => ({
      auth: { isAuthenticated: true, isLoading: false, admin },
    })),

  updateAdminUser: (admin) =>
    set((state) => ({
      auth: { ...state.auth, admin },
    })),

  /**
   * Verifies the cookie against GET /auth/me. A 401 means no valid session; a
   * network failure also leaves the app signed out so the login page is usable.
   *
   * This never navigates. Sending an unauthenticated visitor to /login is
   * ProtectedRoute's job alone (public pages such as /reset-password must
   * render for signed-out operators arriving from an email link).
   */
  initializeAuth: async () => {
    if (authHydrationStarted) return;
    authHydrationStarted = true;

    try {
      const admin = await getMe();
      set({ auth: { isAuthenticated: true, isLoading: false, admin } });
    } catch {
      // 401 or network failure: quietly record "signed out".
      set({ auth: emptyAuth(false) });
    }
  },

  clearAuth: () =>
    set({
      auth: emptyAuth(false),
      mobileMenuOpen: false,
    }),

  logout: async () => {
    try {
      await logoutAdmin();
    } catch (error) {
      // Local sign-out still wins: a stale session must not keep the UI open.
      console.error("Logout request failed", error);
    } finally {
      clearLegacyAuthStorage();
      set({
        auth: emptyAuth(false),
        mobileMenuOpen: false,
      });
    }
  },
}));

// A 401 from any endpoint except /auth/login clears local auth. http.ts only
// navigates to /login when the current path is not a public route.
setUnauthorizedHandler(() => {
  useAppStore.getState().clearAuth();
});
