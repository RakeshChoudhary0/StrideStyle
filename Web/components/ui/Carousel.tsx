"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/format";

export function Carousel({
  children,
  className,
  itemClassName,
}: {
  children: React.ReactNode;
  className?: string;
  itemClassName?: string;
}) {
  const ref = React.useRef<HTMLDivElement>(null);

  const scrollBy = (direction: -1 | 1) => {
    const el = ref.current;
    if (!el) return;
    const amount = el.clientWidth * 0.9;
    el.scrollBy({ left: direction * amount, behavior: "smooth" });
  };

  return (
    <div className={cn("relative", className)}>
      <div
        ref={ref}
        className={cn(
          "flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          itemClassName,
        )}
      >
        {children}
      </div>
      <button
        type="button"
        onClick={() => scrollBy(-1)}
        aria-label="Previous"
        className="absolute left-2 top-1/2 -translate-y-1/2 hidden h-9 w-9 items-center justify-center rounded-full border border-border bg-surface/90 text-foreground shadow-sm hover:bg-surface md:flex"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => scrollBy(1)}
        aria-label="Next"
        className="absolute right-2 top-1/2 -translate-y-1/2 hidden h-9 w-9 items-center justify-center rounded-full border border-border bg-surface/90 text-foreground shadow-sm hover:bg-surface md:flex"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

export function CarouselItem({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={cn("snap-start shrink-0", className)} />;
}