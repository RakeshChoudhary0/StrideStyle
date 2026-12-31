import { Suspense } from "react";
import CheckoutForm from "@/components/store/CheckoutForm";
import { Skeleton } from "@/components/ui/Skeleton";

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto grid w-full max-w-[1200px] grid-cols-1 gap-8 px-4 pb-32 pt-28 sm:px-6 lg:grid-cols-[1fr_380px] lg:px-12">
          <Skeleton className="h-[420px] w-full" />
          <Skeleton className="h-[360px] w-full" />
        </div>
      }
    >
      <CheckoutForm />
    </Suspense>
  );
}
