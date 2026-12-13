import { create } from "zustand";
import type { AdminUser } from "@/types";
import { initialAdminUser } from "@/mocks/operations";

type ThemeMode = "light" | "dark";

interface AuthState {
  isAuthenticated: boolean;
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
  setAuthSession: (admin: AdminUser, rememberMe: boolean) => void;
  updateAdminUser: (admin: AdminUser) => void;
  logout: () => void;
}

const THEME_KEY = "stridestyle_theme";
const AUTH_KEY = "stridestyle_auth";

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

function getInitialAuth(): AuthState {
  try {
    const persisted =
      localStorage.getItem(AUTH_KEY) ?? sessionStorage.getItem(AUTH_KEY);
    if (persisted) {
      const parsed = JSON.parse(persisted) as AuthState;
      if (parsed && parsed.isAuthenticated && parsed.admin) {
        return parsed;
      }
    }
  } catch {
    // ignore parse error
  }
  return { isAuthenticated: false, admin: null };
}

const initialTheme = getInitialTheme();
applyThemeClass(initialTheme);

export const useAppStore = create<AppState>((set) => ({
  theme: initialTheme,
  sidebarCollapsed: false,
  mobileMenuOpen: false,
  commandPaletteOpen: false,
  auth: getInitialAuth(),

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

  setAuthSession: (admin, rememberMe) =>
    set(() => {
      const next: AuthState = { isAuthenticated: true, admin };
      try {
        if (rememberMe) {
          localStorage.setItem(AUTH_KEY, JSON.stringify(next));
          sessionStorage.removeItem(AUTH_KEY);
        } else {
          sessionStorage.setItem(AUTH_KEY, JSON.stringify(next));
          localStorage.removeItem(AUTH_KEY);
        }
      } catch {
        // ignore
      }
      return { auth: next };
    }),

  updateAdminUser: (admin) =>
    set((state) => {
      const next: AuthState = { ...state.auth, admin: admin ?? initialAdminUser };
      try {
        if (localStorage.getItem(AUTH_KEY)) {
          localStorage.setItem(AUTH_KEY, JSON.stringify(next));
        } else if (sessionStorage.getItem(AUTH_KEY)) {
          sessionStorage.setItem(AUTH_KEY, JSON.stringify(next));
        }
      } catch {
        // ignore
      }
      return { auth: next };
    }),

  logout: () =>
    set(() => {
      try {
        localStorage.removeItem(AUTH_KEY);
        sessionStorage.removeItem(AUTH_KEY);
      } catch {
        // ignore
      }
      return {
        auth: { isAuthenticated: false, admin: null },
        mobileMenuOpen: false,
      };
    }),
}));
