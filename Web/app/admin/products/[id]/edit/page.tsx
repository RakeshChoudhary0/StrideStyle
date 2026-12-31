"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import ProductForm from "@/components/admin/ProductForm";
import { Skeleton } from "@/components/ui/Skeleton";

function EditProductClient() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  return <ProductForm productId={id} />;
}

export default function EditProductPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <EditProductClient />
    </Suspense>
  );
}
