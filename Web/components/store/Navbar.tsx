"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Menu, Search, ShoppingBag, Store, User } from "lucide-react";
import { useCartStore } from "@/store/cart";
import { useUIStore } from "@/store/ui";

const NAV_LINKS = [
  { href: "/", name: "Home" },
  { href: "/store", name: "Shop" },
  { href: "/brands/munkandmurphy", name: "Munk & Murphy" },
  { href: "/brands/cheatxcode", name: "CheatXCode" },
  { href: "/contact", name: "Contact" },
];

export default function Navbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const items = useCartStore((state) => state.items);
  const { setCartOpen, setMobileMenuOpen } = useUIStore();
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 15);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <>
      {/* Desktop header */}
      <header
        className={`fixed left-0 top-0 z-40 hidden w-full items-center justify-between px-6 antialiased transition-all duration-200 md:flex lg:px-12 ${
          scrolled ? "h-16 border-b border-border bg-surface/95 backdrop-blur-md" : "h-20 border-b border-transparent bg-surface/80 backdrop-blur"
        }`}
      >
        <Link href="/" className="shrink-0 font-display text-xl font-medium tracking-tight text-foreground lg:text-2xl">
          StrideStyle
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-1">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`whitespace-nowrap px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] transition-colors ${
                isActive(link.href) ? "text-foreground" : "text-text-muted hover:text-foreground"
              }`}
            >
              {link.name}
            </Link>
          ))}
        </nav>
        <div className="flex shrink-0 items-center justify-end gap-1.5">
          <Link href="/store" aria-label="Search the store" className="rounded-full p-2.5 text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950">
            <Search className="h-[19px] w-[19px]" />
          </Link>
          <Link href="/account" aria-label="Account and orders" className="rounded-full p-2.5 text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950">
            <User className="h-[19px] w-[19px]" />
          </Link>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label="Open bag"
            className="relative cursor-pointer rounded-full p-2.5 text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950"
          >
            <ShoppingBag className="h-[19px] w-[19px]" />
            {totalItems > 0 && (
              <span className="absolute right-1 top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-zinc-950 px-1 text-[10px] font-bold text-white">
                {totalItems}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Mobile top header */}
      <header
        className={`fixed left-0 top-0 z-40 flex w-full items-center justify-between px-4 antialiased transition-all duration-200 md:hidden ${
          scrolled ? "h-12 border-b border-border bg-surface/95 backdrop-blur-md" : "h-14 border-b border-border bg-surface/90 backdrop-blur"
        }`}
      >
        <button
          type="button"
          aria-label="Open menu"
          onClick={() => setMobileMenuOpen(true)}
          className="cursor-pointer rounded-full p-2 text-zinc-800 hover:bg-zinc-100"
        >
          <Menu className="h-5 w-5" />
        </button>
        <Link href="/" className="font-display text-lg font-medium tracking-tight text-foreground">
          StrideStyle
        </Link>
        <button
          type="button"
          aria-label="Open bag"
          onClick={() => setCartOpen(true)}
          className="relative cursor-pointer rounded-full p-2 text-zinc-800 hover:bg-zinc-100"
        >
          <ShoppingBag className="h-[19px] w-[19px]" />
          {totalItems > 0 && (
            <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-zinc-950 px-1 text-[9px] font-bold text-white">
              {totalItems}
            </span>
          )}
        </button>
      </header>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 z-40 w-full border-t border-zinc-200 bg-white/95 pb-[max(env(safe-area-inset-bottom),8px)] pt-1 backdrop-blur-md md:hidden"
      >
        <div className="flex h-12 items-center justify-around px-2">
          <Link href="/" className={`flex h-full min-w-16 flex-col items-center justify-center gap-1 ${isActive("/") ? "text-zinc-950" : "text-zinc-400"}`}>
            <Home className="h-[19px] w-[19px]" />
            <span className="text-[10px] font-bold uppercase tracking-wider">Home</span>
          </Link>
          <Link href="/store" className={`flex h-full min-w-16 flex-col items-center justify-center gap-1 ${isActive("/store") ? "text-zinc-950" : "text-zinc-400"}`}>
            <Store className="h-[19px] w-[19px]" />
            <span className="text-[10px] font-bold uppercase tracking-wider">Shop</span>
          </Link>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="relative flex h-full min-w-16 cursor-pointer flex-col items-center justify-center gap-1 text-zinc-600"
          >
            <span className="relative">
              <ShoppingBag className="h-[19px] w-[19px]" />
              {totalItems > 0 && (
                <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-zinc-950 px-1 text-[9px] font-bold text-white">
                  {totalItems}
                </span>
              )}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider">Bag</span>
          </button>
          <Link href="/account" className={`flex h-full min-w-16 flex-col items-center justify-center gap-1 ${isActive("/account") ? "text-zinc-950" : "text-zinc-400"}`}>
            <User className="h-[19px] w-[19px]" />
            <span className="text-[10px] font-bold uppercase tracking-wider">Account</span>
          </Link>
        </div>
      </nav>
    </>
  );
}
