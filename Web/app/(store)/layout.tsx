import { Suspense } from "react";
import Navbar from "@/components/store/Navbar";
import Footer from "@/components/store/Footer";
import CartDrawer from "@/components/store/CartDrawer";
import MobileDrawer from "@/components/store/MobileDrawer";

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback={<div className="h-14 w-full border-b border-zinc-100 bg-white md:h-20" />}>
        <Navbar />
      </Suspense>
      <Suspense fallback={null}>
        <MobileDrawer />
      </Suspense>
      <CartDrawer />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
