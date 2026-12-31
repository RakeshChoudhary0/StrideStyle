"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { useUIStore } from "@/store/ui";
import { useCustomerAuth } from "@/store/auth";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/store", label: "Shop All" },
  { href: "/brands/munkandmurphy", label: "Munk & Murphy · T-Shirts" },
  { href: "/brands/cheatxcode", label: "CheatXCode · Trousers & Trackpants" },
  { href: "/cart", label: "Bag" },
  { href: "/account", label: "Account" },
  { href: "/contact", label: "Contact" },
];

export default function MobileDrawer() {
  const pathname = usePathname();
  const { mobileMenuOpen, setMobileMenuOpen } = useUIStore();
  const session = useCustomerAuth((state) => state.session);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Navigation menu"
      className={`fixed inset-0 z-50 md:hidden transition-opacity duration-200 ${
        mobileMenuOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      <button
        type="button"
        aria-label="Close menu"
        onClick={() => setMobileMenuOpen(false)}
        className="absolute inset-0 h-full w-full cursor-default bg-black/45"
      />
      <aside
        className={`absolute left-0 top-0 flex h-full w-[82%] max-w-xs flex-col bg-white shadow-2xl transition-transform duration-300 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-zinc-200 px-4">
          <Link href="/" onClick={() => setMobileMenuOpen(false)} className="text-base font-black uppercase tracking-tight text-zinc-950">
            StrideStyle
          </Link>
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMobileMenuOpen(false)}
            className="cursor-pointer p-2 text-zinc-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto p-3">
          {LINKS.map((link) => {
            const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`block border-b border-zinc-100 px-3 py-3.5 text-xs font-bold uppercase tracking-wider ${
                  active ? "text-zinc-950" : "text-zinc-500"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-zinc-200 p-4 text-[11px] text-zinc-500">
          {session?.user ? `Signed in as ${session.user.name}` : "Sign in to track orders and save addresses."}
        </div>
      </aside>
    </div>
  );
}
