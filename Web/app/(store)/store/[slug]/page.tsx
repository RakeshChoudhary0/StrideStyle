import { Suspense } from "react";
import ProductDetailClient from "@/features/Store/ProductDetailClient";
import { Skeleton } from "@/components/ui/Skeleton";

export default function ProductDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-[1440px] px-4 pb-28 pt-20 sm:px-6 md:pt-28 lg:px-12">
          <Skeleton className="mb-6 h-8 w-48" />
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <Skeleton className="aspect-[4/5] w-full lg:col-span-6" />
            <Skeleton className="h-80 w-full lg:col-span-6" />
          </div>
        </div>
      }
    >
      <ProductDetailClient />
    </Suspense>
  );
}
