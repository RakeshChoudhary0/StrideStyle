import * as React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Bell,
  ChevronRight,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  ShoppingBag,
  Sun,
  User as UserIcon,
} from "lucide-react";
import { cn, formatDateTime } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/services/api";
import {
  DropdownItem,
  DropdownMenu,
  DropdownSeparator,
} from "@/components/ui/DropdownMenu";

function buildBreadcrumbs(pathname: string): Array<{ label: string; to?: string }> {
  if (pathname === "/") return [{ label: "Dashboard" }];
  const parts = pathname.split("/").filter(Boolean);
  const crumbs: Array<{ label: string; to?: string }> = [
    { label: "Dashboard", to: "/" },
  ];

  const labelMap: Record<string, string> = {
    products: "Products",
    new: "Add Product",
    edit: "Edit Product",
    categories: "Categories",
    orders: "Orders",
    customers: "Customers",
    inventory: "Inventory",
    reports: "Reports",
    coupons: "Coupons",
    settings: "Settings",
  };

  let acc = "";
  parts.forEach((part, idx) => {
    acc += `/${part}`;
    const isLast = idx === parts.length - 1;
    const label = labelMap[part] ?? part;
    crumbs.push({
      label,
      to: isLast ? undefined : acc,
    });
  });
  return crumbs;
}

export const TopBar: React.FC = () => {
  const {
    theme,
    toggleTheme,
    setMobileMenuOpen,
    setCommandPaletteOpen,
    auth,
    logout,
  } = useAppStore();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [notifOpen, setNotifOpen] = React.useState(false);
  const notifRef = React.useRef<HTMLDivElement>(null);

  const breadcrumbs = buildBreadcrumbs(location.pathname);

  const { data: notifications = [] } = useQuery({
    queryKey: ["notifications"],
    queryFn: getNotifications,
  });

  const markOneMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const markAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  React.useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandPaletteOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setCommandPaletteOpen]);

  const adminName = auth.admin?.name ?? "Admin";
  const initials = adminName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-sm px-4 sm:px-6">
      {/* Left: Hamburger + Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open navigation menu"
          className="md:hidden rounded-[8px] p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] cursor-pointer"
        >
          <Menu className="h-5 w-5" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0">
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={`${crumb.label}-${idx}`}>
              {idx > 0 && (
                <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
              )}
              {crumb.to ? (
                <Link
                  to={crumb.to}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors truncate"
                >
                  {crumb.label}
                </Link>
              ) : (
                <span className="font-semibold text-[var(--text-primary)] truncate">
                  {crumb.label}
                </span>
              )}
            </React.Fragment>
          ))}
        </nav>
      </div>

      {/* Right: Global Search, Theme Toggle, Notifications, Profile */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex h-9 items-center gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-muted)]/60 px-3 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors cursor-pointer"
        >
          <Search className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden sm:inline">Search products, orders...</span>
          <kbd className="hidden lg:inline-flex items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
            ⌘K
          </kbd>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          {theme === "dark" ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>

        {/* Notifications dropdown */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((o) => !o)}
            aria-label="Notifications"
            className="relative flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#4F46E5] px-1 text-[10px] font-semibold text-white tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl overflow-hidden z-50">
              <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-subtle)]">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Notifications
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => markAllMutation.mutate()}
                    className="text-[11px] font-medium text-[#4F46E5] hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border-subtle)]">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                    All caught up.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        if (!n.isRead) markOneMutation.mutate(n.id);
                        setNotifOpen(false);
                        navigate(n.href);
                      }}
                      className={cn(
                        "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-muted)]/70 cursor-pointer",
                        !n.isRead && "bg-indigo-50/40 dark:bg-indigo-950/20"
                      )}
                    >
                      <div
                        className={cn(
                          "mt-0.5 flex h-7 w-7 items-center justify-center rounded-full shrink-0",
                          n.type === "order"
                            ? "bg-indigo-100 text-[#4F46E5] dark:bg-indigo-950 dark:text-indigo-300"
                            : "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                        )}
                      >
                        {n.type === "order" ? (
                          <ShoppingBag className="h-3.5 w-3.5" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {n.title}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 line-clamp-2">
                          {n.description}
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)] mt-1 tabular-nums">
                          {formatDateTime(n.createdAt)}
                        </p>
                      </div>
                      {!n.isRead && (
                        <span className="mt-1.5 h-2 w-2 rounded-full bg-[#4F46E5] shrink-0" />
                      )}
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Admin Avatar Dropdown */}
        <DropdownMenu
          trigger={
            <button
              type="button"
              aria-label="Admin profile menu"
              className="flex items-center gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1.5 hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#4F46E5] text-[11px] font-semibold text-white">
                {initials}
              </span>
              <span className="hidden sm:inline text-xs font-medium text-[var(--text-primary)] max-w-[110px] truncate">
                {adminName}
              </span>
            </button>
          }
        >
          <div className="px-2.5 py-2 border-b border-[var(--border-subtle)] mb-1">
            <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
              {adminName}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] truncate">
              {auth.admin?.email ?? "admin@stridestyle.com"}
            </p>
          </div>
          <DropdownItem
            icon={<UserIcon className="h-3.5 w-3.5" />}
            onClick={() => navigate("/settings?tab=profile")}
          >
            Admin Profile
          </DropdownItem>
          <DropdownItem
            icon={<Settings className="h-3.5 w-3.5" />}
            onClick={() => navigate("/settings")}
          >
            Store Settings
          </DropdownItem>
          <DropdownSeparator />
          <DropdownItem
            danger
            icon={<LogOut className="h-3.5 w-3.5" />}
            onClick={logout}
          >
            Logout
          </DropdownItem>
        </DropdownMenu>
      </div>
    </header>
  );
};
