"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  User,
  Home,
  ShoppingBag,
  Mail,
  X,
  Plus,
  Minus,
  Trash2,
  ArrowRight,
  LucideIcon,
} from "lucide-react";

interface NavLinkItem {
  name: string;
  href: string;
  icon: LucideIcon;
  shortName: string;
}

const NAV_LINKS: NavLinkItem[] = [
  { name: "Home", href: "/", icon: Home, shortName: "Home" },
  { name: "Shop", href: "/shop", icon: ShoppingBag, shortName: "Shop" },
  { name: "Contact Us", href: "/contact", icon: Mail, shortName: "Contact" },
];

// Replace with your real Cart Context / Zustand store later
interface CartItem {
  id: string;
  name: string;
  size: string;
  price: number;
  quantity: number;
}

const Navbar = () => {
  const pathname = usePathname();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Sample state so the slide-over drawer works immediately
  const [cartItems, setCartItems] = useState<CartItem[]>([
    {
      id: "1",
      name: "Stride Air Runner",
      size: "UK 9",
      price: 4999,
      quantity: 1,
    },
  ]);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 15);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Lock body scroll when cart drawer is open
  useEffect(() => {
    document.body.style.overflow = isCartOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isCartOpen]);

  const checkActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cartItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  const updateQty = (id: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.id === id
            ? { ...item, quantity: Math.max(0, item.quantity + delta) }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  return (
    <>
      {/* Desktop Top Navbar */}
      <header
        className={`fixed top-0 left-0 w-full z-40 hidden md:flex items-center justify-between px-6 lg:px-12 h-20 select-none transition-all duration-300 antialiased ${
          isScrolled
            ? "bg-background/95 backdrop-blur-md border-b border-border shadow-[0_2px_20px_rgba(0,0,0,0.02)]"
            : "bg-transparent"
        }`}
      >
        {/* Left Logo */}
        <div className="shrink-0 min-w-[150px]">
          <Link
            href="/"
            className="text-lg lg:text-xl font-black tracking-tight uppercase text-foreground"
          >
            Stride Style
          </Link>
        </div>

        {/* Center Navigation Capsule: Home, Shop, Contact Us */}
        <nav className="flex items-center gap-1 p-1.5 rounded-full border border-border bg-background/90 shadow-xs backdrop-blur-xs">
          {NAV_LINKS.map((link) => {
            const isActive = checkActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`text-xs uppercase tracking-wider font-bold transition-all duration-200 rounded-full px-5 py-2 whitespace-nowrap ${
                  isActive
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-text-secondary hover:text-foreground hover:bg-surface"
                }`}
              >
                {link.name}
              </Link>
            );
          })}
        </nav>

        {/* Right Side: User Profile & Cart Slide-Over Trigger */}
        <div className="flex items-center justify-end gap-2 shrink-0 min-w-37.5">
          <Link
            href="/profile"
            aria-label="User Profile"
            className={`p-2.5 rounded-full transition-all duration-200 ${
              checkActive("/profile")
                ? "text-foreground bg-surface"
                : "text-text-secondary hover:text-foreground hover:bg-surface"
            }`}
          >
            <User className="w-[19px] h-[19px]" strokeWidth={2} />
          </Link>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label="Open Cart"
            className="p-2.5 rounded-full relative text-text-secondary hover:text-foreground hover:bg-surface transition-all duration-200 cursor-pointer"
          >
            <ShoppingBag className="w-[19px] h-[19px]" strokeWidth={2} />
            {totalItems > 0 && (
              <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                {totalItems}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Mobile Top Header (Brand + Profile + Cart Trigger) */}
      <header
        className={`fixed top-0 left-0 w-full z-40 flex md:hidden items-center justify-between px-4 h-14 select-none transition-all duration-200 antialiased ${
          isScrolled
            ? "bg-background/95 backdrop-blur-md border-b border-border"
            : "bg-background/80 backdrop-blur-xs"
        }`}
      >
        <Link
          href="/"
          className="text-base font-black tracking-tight uppercase text-foreground"
        >
          Stride Style
        </Link>

        <div className="flex items-center gap-1">
          <Link
            href="/profile"
            aria-label="User Profile"
            className={`p-2 rounded-full transition-colors ${
              checkActive("/profile")
                ? "text-foreground bg-surface"
                : "text-text-secondary"
            }`}
          >
            <User className="w-[18px] h-[18px]" strokeWidth={2} />
          </Link>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label="Open Cart"
            className="p-2 rounded-full relative text-foreground cursor-pointer"
          >
            <ShoppingBag className="w-[18px] h-[18px]" strokeWidth={2} />
            {totalItems > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-primary text-primary-foreground text-[9px] font-bold flex items-center justify-center">
                {totalItems}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar: Home, Shop, Contact, Profile */}
      <nav className="fixed bottom-0 left-0 w-full z-40 md:hidden bg-background/95 backdrop-blur-md border-t border-border pb-[max(env(safe-area-inset-bottom),10px)] pt-2 select-none antialiased shadow-[0_-4px_24px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-around h-12 px-2">
          {[
            ...NAV_LINKS,
            {
              name: "Profile",
              href: "/profile",
              icon: User,
              shortName: "Profile",
            },
          ].map((link) => {
            const isActive = checkActive(link.href);
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex flex-col items-center justify-center gap-1 h-full min-w-[64px] transition-colors ${
                  isActive ? "text-foreground" : "text-text-muted"
                }`}
              >
                <Icon
                  className="w-[19px] h-[19px]"
                  strokeWidth={isActive ? 2.4 : 1.8}
                />
                <span className="text-[10px] uppercase tracking-wider font-bold">
                  {link.shortName}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Cart Slide-Over Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cartItems}
        subtotal={subtotal}
        onUpdateQty={updateQty}
      />
    </>
  );
};

export default Navbar;

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  subtotal: number;
  onUpdateQty: (id: string, delta: number) => void;
}

const CartDrawer = ({
  isOpen,
  onClose,
  items,
  subtotal,
  onUpdateQty,
}: CartDrawerProps) => {
  return (
    <div
      className={`fixed inset-0 z-500 transition-opacity duration-300 ${
        isOpen
          ? "opacity-100 pointer-events-auto"
          : "opacity-0 pointer-events-none"
      }`}
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
      />

      {/* Slide Panel */}
      <aside
        aria-label="Shopping Cart"
        className={`fixed top-0 right-0 h-full w-full max-w-md bg-background border-l border-border shadow-2xl flex flex-col transition-transform duration-300 ease-out ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-5 h-16 border-b border-border">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-black uppercase tracking-wider text-foreground">
              Your Bag
            </h2>
            <span className="text-xs font-semibold text-text-muted">
              ({items.reduce((sum, i) => sum + i.quantity, 0)})
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Cart"
            className="p-2 rounded-full text-text-secondary hover:text-foreground hover:bg-surface transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Items */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-10 h-10 text-text-muted mb-3" />
              <p className="text-sm font-semibold text-foreground">
                Your bag is empty
              </p>
              <p className="text-xs text-text-secondary mt-1 mb-5">
                Explore our latest footwear and add your favorites.
              </p>
              <Link
                href="/shop"
                onClick={onClose}
                className="px-5 py-2.5 rounded-full bg-primary text-primary-foreground text-xs font-bold uppercase tracking-wider"
              >
                Start Shopping
              </Link>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-surface border border-border"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-foreground truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-text-secondary mt-0.5">
                    Size: {item.size}
                  </p>
                  <p className="text-sm font-bold text-foreground mt-1.5">
                    ₹{(item.price * item.quantity).toLocaleString("en-IN")}
                  </p>
                </div>

                {/* Quantity Controls */}
                <div className="flex items-center gap-2 bg-background border border-border rounded-full px-2 py-1">
                  <button
                    type="button"
                    onClick={() => onUpdateQty(item.id, -1)}
                    aria-label="Decrease quantity"
                    className="p-1 text-text-secondary hover:text-foreground cursor-pointer"
                  >
                    {item.quantity === 1 ? (
                      <Trash2 className="w-3.5 h-3.5 text-accent-sale" />
                    ) : (
                      <Minus className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <span className="text-xs font-bold w-5 text-center text-foreground">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateQty(item.id, 1)}
                    aria-label="Increase quantity"
                    className="p-1 text-text-secondary hover:text-foreground cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Drawer Footer */}
        {items.length > 0 && (
          <div className="p-5 border-t border-border bg-surface/60 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-text-secondary font-medium">Subtotal</span>
              <span className="text-base font-black text-foreground">
                ₹{subtotal.toLocaleString("en-IN")}
              </span>
            </div>
            <p className="text-[11px] text-text-muted">
              Shipping & taxes calculated at checkout.
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Link
                href="/cart"
                onClick={onClose}
                className="py-3 px-4 rounded-full border border-border bg-background text-foreground text-xs font-bold uppercase tracking-wider text-center hover:bg-surface transition-colors"
              >
                View Cart
              </Link>
              <Link
                href="/checkout"
                onClick={onClose}
                className="py-3 px-4 rounded-full bg-primary text-primary-foreground text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity"
              >
                Checkout
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
