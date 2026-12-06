"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  User,
  Home,
  Store,
  ShoppingBag,
  Mail,
  Heart,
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

const DESKTOP_NAV_LINKS: NavLinkItem[] = [
  { name: "Home", href: "/", icon: Home, shortName: "Home" },
  { name: "Shop", href: "/store", icon: Store, shortName: "Shop" },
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

const INITIAL_CART: CartItem[] = [
  {
    id: "1",
    name: "Heavyweight Boxy Tee — Black",
    size: "L",
    price: 1299,
    quantity: 1,
  },
];

const Navbar = () => {
  const pathname = usePathname();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>(INITIAL_CART);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 15);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!isCartOpen) {
      document.body.style.overflow = "";
      return;
    }

    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsCartOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isCartOpen]);

  const isActiveRoute = (href: string) =>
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
        className={`fixed top-0 left-0 w-full z-40 hidden md:flex items-center justify-between px-6 lg:px-12 select-none transition-[height,background-color,border-color] duration-200 antialiased ${
          isScrolled
            ? "h-16 bg-white/95 backdrop-blur-md border-b border-zinc-200"
            : "h-20 bg-white/80 backdrop-blur-xs border-b border-transparent"
        }`}
      >
        {/* Left Logo */}
        <div className="shrink-0 min-w-[160px]">
          <Link
            href="/"
            className="text-lg lg:text-xl font-black tracking-tight uppercase text-zinc-950 font-streethead"
          >
            Stride Style
          </Link>
        </div>

        {/* Center Navigation Capsule */}
        <nav
          aria-label="Primary Navigation"
          className="flex items-center gap-1 p-1.5 rounded-full border border-zinc-200 bg-white shadow-2xs"
        >
          {DESKTOP_NAV_LINKS.map((link) => {
            const active = isActiveRoute(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`text-xs uppercase tracking-wider font-bold transition-colors duration-200 rounded-full px-5 py-2 whitespace-nowrap ${
                  active
                    ? "bg-zinc-950 text-white"
                    : "text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100"
                }`}
              >
                {link.name}
              </Link>
            );
          })}
        </nav>

        {/* Right Side: Favorites, Profile & Cart Trigger */}
        <div className="flex items-center justify-end gap-1.5 shrink-0 min-w-[160px]">
          <Link
            href="/favorites"
            aria-label="Favorites"
            aria-current={isActiveRoute("/favorites") ? "page" : undefined}
            className={`p-2.5 rounded-full transition-colors duration-200 ${
              isActiveRoute("/favorites")
                ? "text-zinc-950 bg-zinc-100"
                : "text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100"
            }`}
          >
            <Heart className="w-[19px] h-[19px]" strokeWidth={2} />
          </Link>

          <Link
            href="/profile"
            aria-label="Orders and Profile"
            aria-current={isActiveRoute("/profile") ? "page" : undefined}
            className={`p-2.5 rounded-full transition-colors duration-200 ${
              isActiveRoute("/profile")
                ? "text-zinc-950 bg-zinc-100"
                : "text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100"
            }`}
          >
            <User className="w-[19px] h-[19px]" strokeWidth={2} />
          </Link>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label="Open Cart"
            className="p-2.5 rounded-full relative text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 transition-colors duration-200 cursor-pointer"
          >
            <ShoppingBag className="w-[19px] h-[19px]" strokeWidth={2} />
            {totalItems > 0 && (
              <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-zinc-950 text-white text-[10px] font-bold flex items-center justify-center">
                {totalItems}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Mobile Top Header: Brand + Contact + Favorites */}
      <header
        className={`fixed top-0 left-0 w-full z-40 flex md:hidden items-center justify-between px-4 select-none transition-[height,background-color,border-color] duration-200 antialiased ${
          isScrolled
            ? "h-12 bg-white/95 backdrop-blur-md border-b border-zinc-200"
            : "h-14 bg-white/90 backdrop-blur-xs border-b border-zinc-100"
        }`}
      >
        <Link
          href="/"
          className="text-base font-black tracking-tight uppercase text-zinc-950 font-streethead"
        >
          Stride Style
        </Link>

        <div className="flex items-center gap-1.5">
          <Link
            href="/contact"
            aria-label="Contact Us"
            aria-current={isActiveRoute("/contact") ? "page" : undefined}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider transition-colors ${
              isActiveRoute("/contact")
                ? "bg-zinc-950 text-white"
                : "text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100"
            }`}
          >
            <Mail className="w-3.5 h-3.5" strokeWidth={2} />
            <span>Contact</span>
          </Link>

          <Link
            href="/favorites"
            aria-label="Favorites"
            aria-current={isActiveRoute("/favorites") ? "page" : undefined}
            className={`p-2 rounded-full transition-colors ${
              isActiveRoute("/favorites")
                ? "text-zinc-950 bg-zinc-100"
                : "text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100"
            }`}
          >
            <Heart className="w-[18px] h-[18px]" strokeWidth={2} />
          </Link>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar: Home, Shop, Cart, Profile */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 left-0 w-full z-40 md:hidden bg-white/95 backdrop-blur-md border-t border-zinc-200 pb-[max(env(safe-area-inset-bottom),10px)] pt-2 select-none antialiased"
      >
        <div className="flex items-center justify-around h-12 px-2">
          <Link
            href="/"
            aria-current={isActiveRoute("/") ? "page" : undefined}
            className={`flex flex-col items-center justify-center gap-1 h-full min-w-[64px] transition-colors ${
              isActiveRoute("/") ? "text-zinc-950" : "text-zinc-400"
            }`}
          >
            <Home
              className="w-[19px] h-[19px]"
              strokeWidth={isActiveRoute("/") ? 2.4 : 1.8}
            />
            <span className="text-[10px] uppercase tracking-wider font-bold">
              Home
            </span>
          </Link>

          <Link
            href="/store"
            aria-current={isActiveRoute("/store") ? "page" : undefined}
            className={`flex flex-col items-center justify-center gap-1 h-full min-w-[64px] transition-colors ${
              isActiveRoute("/store") ? "text-zinc-950" : "text-zinc-400"
            }`}
          >
            <Store
              className="w-[19px] h-[19px]"
              strokeWidth={isActiveRoute("/store") ? 2.4 : 1.8}
            />
            <span className="text-[10px] uppercase tracking-wider font-bold">
              Shop
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label="Open Cart"
            className={`relative flex flex-col items-center justify-center gap-1 h-full min-w-[64px] transition-colors cursor-pointer ${
              isCartOpen || isActiveRoute("/cart")
                ? "text-zinc-950"
                : "text-zinc-400"
            }`}
          >
            <div className="relative">
              <ShoppingBag
                className="w-[19px] h-[19px]"
                strokeWidth={isCartOpen || isActiveRoute("/cart") ? 2.4 : 1.8}
              />
              {totalItems > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-zinc-950 text-white text-[9px] font-bold flex items-center justify-center">
                  {totalItems}
                </span>
              )}
            </div>
            <span className="text-[10px] uppercase tracking-wider font-bold">
              Cart
            </span>
          </button>

          <Link
            href="/profile"
            aria-current={isActiveRoute("/profile") ? "page" : undefined}
            className={`flex flex-col items-center justify-center gap-1 h-full min-w-[64px] transition-colors ${
              isActiveRoute("/profile") ? "text-zinc-950" : "text-zinc-400"
            }`}
          >
            <User
              className="w-[19px] h-[19px]"
              strokeWidth={isActiveRoute("/profile") ? 2.4 : 1.8}
            />
            <span className="text-[10px] uppercase tracking-wider font-bold">
              Profile
            </span>
          </Link>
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
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart"
      className={`fixed inset-0 z-50 transition-opacity duration-300 ${
        isOpen
          ? "opacity-100 pointer-events-auto"
          : "opacity-0 pointer-events-none"
      }`}
    >
      {/* Backdrop */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close cart backdrop"
        className="fixed inset-0 w-full h-full bg-black/40 backdrop-blur-[2px] cursor-default"
      />

      {/* Slide Panel */}
      <aside
        className={`fixed top-0 right-0 h-full z-50 w-full max-w-md bg-white border-l border-zinc-200 shadow-2xl flex flex-col transition-transform duration-300 ease-out ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-5 h-16 border-b border-zinc-200">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-black uppercase tracking-wider text-zinc-950 font-streethead">
              Your Bag
            </h2>
            <span className="text-xs font-semibold text-zinc-500">
              ({items.reduce((sum, i) => sum + i.quantity, 0)})
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Cart"
            className="p-2 rounded-full text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Items */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-10 h-10 text-zinc-400 mb-3" />
              <p className="text-sm font-semibold text-zinc-950">
                Your bag is empty
              </p>
              <p className="text-xs text-zinc-500 mt-1 mb-5">
                Explore our latest trackpants and t-shirts to get started.
              </p>
              <Link
                href="/store"
                onClick={onClose}
                className="px-5 py-2.5 rounded-full bg-zinc-950 text-white text-xs font-bold uppercase tracking-wider"
              >
                Start Shopping
              </Link>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-zinc-50 border border-zinc-200"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-zinc-950 truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Size: {item.size}
                  </p>
                  <p className="text-sm font-bold text-zinc-950 mt-1.5">
                    ₹{(item.price * item.quantity).toLocaleString("en-IN")}
                  </p>
                </div>

                {/* Quantity Controls */}
                <div className="flex items-center gap-2 bg-white border border-zinc-200 rounded-full px-2 py-1">
                  <button
                    type="button"
                    onClick={() => onUpdateQty(item.id, -1)}
                    aria-label="Decrease quantity"
                    className="p-1 text-zinc-600 hover:text-zinc-950 cursor-pointer"
                  >
                    {item.quantity === 1 ? (
                      <Trash2 className="w-3.5 h-3.5 text-red-600" />
                    ) : (
                      <Minus className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <span className="text-xs font-bold w-5 text-center text-zinc-950">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateQty(item.id, 1)}
                    aria-label="Increase quantity"
                    className="p-1 text-zinc-600 hover:text-zinc-950 cursor-pointer"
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
          <div className="p-5 border-t border-zinc-200 bg-zinc-50 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-600 font-medium">Subtotal</span>
              <span className="text-base font-black text-zinc-950">
                ₹{subtotal.toLocaleString("en-IN")}
              </span>
            </div>
            <p className="text-[11px] text-zinc-500">
              Shipping &amp; taxes calculated at checkout.
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Link
                href="/cart"
                onClick={onClose}
                className="py-3 px-4 rounded-full border border-zinc-300 bg-white text-zinc-950 text-xs font-bold uppercase tracking-wider text-center hover:bg-zinc-100 transition-colors"
              >
                View Cart
              </Link>
              <Link
                href="/checkout"
                onClick={onClose}
                className="py-3 px-4 rounded-full bg-zinc-950 text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 hover:bg-zinc-800 transition-colors"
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
