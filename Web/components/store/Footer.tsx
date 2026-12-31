import Link from "next/link";
import { Mail, ShieldCheck, Truck } from "lucide-react";

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-zinc-200 bg-zinc-50 pb-24 pt-10 md:pb-10">
      <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-12">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="space-y-2">
            <p className="font-display text-xl font-medium tracking-tight text-foreground">StrideStyle</p>
            <p className="max-w-xs text-xs leading-relaxed text-zinc-500">
              Heavyweight tees from Munk & Murphy. Trousers and trackpants from CheatXCode. Built to live in.
            </p>
          </div>
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-text-muted">Shop</p>
            <div className="flex flex-col gap-1.5 text-xs font-semibold text-zinc-700">
              <Link href="/store" className="hover:text-zinc-950">All Products</Link>
              <Link href="/brands/munkandmurphy" className="hover:text-zinc-950">Munk & Murphy</Link>
              <Link href="/brands/cheatxcode" className="hover:text-zinc-950">CheatXCode</Link>
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-text-muted">Account</p>
            <div className="flex flex-col gap-1.5 text-xs font-semibold text-zinc-700">
              <Link href="/account" className="hover:text-zinc-950">Orders & Addresses</Link>
              <Link href="/cart" className="hover:text-zinc-950">Shopping Bag</Link>
              <Link href="/contact" className="hover:text-zinc-950">Contact Us</Link>
            </div>
          </div>
          <div className="space-y-3 text-xs text-zinc-600">
            <p className="flex items-center gap-2"><Truck className="h-4 w-4 text-zinc-950" /> Free delivery above ₹1,499</p>
            <p className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-zinc-950" /> Secure Razorpay, Stripe & COD checkout</p>
            <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-zinc-950" /> support@stridestyle.in</p>
          </div>
        </div>
        <div className="mt-10 flex flex-col justify-between gap-2 border-t border-zinc-200 pt-5 text-[11px] text-zinc-400 sm:flex-row">
          <span>© 2026 Stride Style. All rights reserved.</span>
          <span>Munk & Murphy · CheatXCode</span>
        </div>
      </div>
    </footer>
  );
}
