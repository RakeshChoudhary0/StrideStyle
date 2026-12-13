import * as React from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  Boxes,
  ChevronLeft,
  ChevronRight,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Package,
  Settings,
  ShoppingBag,
  TicketPercent,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";
import { getOrders } from "@/services/api";

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export const Sidebar: React.FC = () => {
  const {
    sidebarCollapsed,
    toggleSidebar,
    mobileMenuOpen,
    setMobileMenuOpen,
    auth,
    logout,
  } = useAppStore();
  const location = useLocation();

  const { data: ordersData } = useQuery({
    queryKey: ["orders", "counts"],
    queryFn: () => getOrders({}),
    staleTime: 30_000,
  });

  const newOrdersCount = ordersData?.counts.placed ?? 0;

  const navItems: NavItem[] = [
    { to: "/", label: "Dashboard", icon: LayoutDashboard },
    { to: "/products", label: "Products", icon: Package },
    { to: "/categories", label: "Categories", icon: FolderTree },
    {
      to: "/orders",
      label: "Orders",
      icon: ShoppingBag,
      badge: newOrdersCount > 0 ? newOrdersCount : undefined,
    },
    { to: "/customers", label: "Customers", icon: Users },
    { to: "/inventory", label: "Inventory", icon: Boxes },
    { to: "/reports", label: "Reports", icon: BarChart3 },
    { to: "/coupons", label: "Coupons", icon: TicketPercent },
    { to: "/settings", label: "Settings", icon: Settings },
  ];

  const isRouteActive = (to: string) => {
    if (to === "/") return location.pathname === "/";
    return location.pathname.startsWith(to);
  };

  const adminName = auth.admin?.name ?? "Admin";
  const adminRole =
    auth.admin?.role === "super_admin"
      ? "Super Admin"
      : auth.admin?.role === "manager"
        ? "Store Manager"
        : "Operations";
  const initials = adminName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const renderContent = (collapsed: boolean, isMobile = false) => (
    <div className="flex h-full flex-col bg-[#111118] text-zinc-200 select-none">
      {/* Brand header */}
      <div
        className={cn(
          "flex h-16 items-center border-b border-white/[0.08] px-4 shrink-0",
          collapsed ? "justify-center" : "justify-between"
        )}
      >
        <NavLink
          to="/"
          onClick={() => isMobile && setMobileMenuOpen(false)}
          className="flex items-center gap-2.5 text-white whitespace-nowrap shrink-0"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#4F46E5] text-white font-display font-bold text-sm tracking-tight shrink-0">
            S
          </span>
          {!collapsed && (
            <span className="font-display text-base font-bold tracking-tight text-white">
              StrideStyle
            </span>
          )}
        </NavLink>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-md p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          !collapsed && (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Collapse sidebar"
              className="hidden lg:flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {/* Expand button when collapsed */}
      {collapsed && !isMobile && (
        <div className="hidden lg:flex justify-center pt-3">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Expand sidebar"
            className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Navigation Links */}
      <nav aria-label="Primary" className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isRouteActive(item.to);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => isMobile && setMobileMenuOpen(false)}
              title={collapsed ? item.label : undefined}
              className={cn(
                "group relative flex items-center gap-3 rounded-[8px] px-3 py-2 text-sm font-medium transition-colors duration-150 whitespace-nowrap",
                collapsed && "justify-center px-2",
                active
                  ? "bg-[#4F46E5] text-white shadow-xs"
                  : "text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
              {item.badge !== undefined && !collapsed && (
                <span
                  className={cn(
                    "tabular-nums rounded-full px-2 py-0.5 text-[11px] font-semibold leading-none",
                    active
                      ? "bg-white/20 text-white"
                      : "bg-[#4F46E5]/25 text-indigo-300"
                  )}
                >
                  {item.badge}
                </span>
              )}
              {item.badge !== undefined && collapsed && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-indigo-400" />
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Admin Profile + Logout */}
      <div className="border-t border-white/[0.08] p-3 shrink-0">
        {!collapsed ? (
          <div className="flex items-center justify-between gap-2.5 rounded-[10px] bg-white/[0.04] p-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-semibold shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">
                  {adminName}
                </p>
                <p className="truncate text-[11px] text-zinc-400">
                  {adminRole}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Logout"
              aria-label="Logout"
              className="rounded-md p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={logout}
            title="Logout"
            aria-label="Logout"
            className="flex w-full items-center justify-center rounded-[8px] p-2 text-zinc-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop / Tablet Sidebar */}
      <aside
        className={cn(
          "no-print hidden md:block shrink-0 border-r border-white/[0.06] transition-[width] duration-200",
          sidebarCollapsed ? "w-[68px]" : "w-[244px]"
        )}
      >
        <div className="sticky top-0 h-screen">{renderContent(sidebarCollapsed)}</div>
      </aside>

      {/* Mobile Off-canvas Drawer */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex md:hidden bg-black/60 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <aside className="h-full w-[260px] shrink-0 shadow-2xl">
            {renderContent(false, true)}
          </aside>
        </div>
      )}
    </>
  );
};
