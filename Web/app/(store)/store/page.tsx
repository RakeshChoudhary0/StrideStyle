import { Suspense } from "react";
import StoreClient from "@/features/Store/StoreClient";
import { ProductGridSkeleton } from "@/components/ui/Skeleton";

export default function StorePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-[1440px] px-4 pb-28 pt-20 sm:px-6 md:pt-28 lg:px-12">
          <div className="mb-8 h-12 w-64 animate-pulse bg-zinc-100" />
          <ProductGridSkeleton count={8} />
        </div>
      }
    >
      <StoreClient />
    </Suspense>
  );
}
