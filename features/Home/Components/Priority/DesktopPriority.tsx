"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const DesktopPriority = ({ TRUST_FEATURES }: any) => {
  return (
    <section
      aria-label="The Stride Promise"
      className="w-full max-w-[1440px] mx-auto px-6 lg:px-12 py-6 antialiased"
    >
      <div className="w-full bg-zinc-950 text-white border border-zinc-800 rounded-sm px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-zinc-800">
          {TRUST_FEATURES.map((feat: any, index: any) => (
            <div
              key={feat.title || index}
              className="flex items-start gap-3.5 py-4 md:py-0 px-0 md:px-5 first:pt-0 first:pl-0 last:pb-0 last:pr-0"
            >
              {/* Crisp Monochrome Icon Badge */}
              <div className="w-9 h-9 rounded-full bg-white text-zinc-950 flex items-center justify-center shrink-0 mt-0.5">
                {feat.icon}
              </div>

              {/* Spec Typography */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-white font-streethead truncate">
                    {feat.title}
                  </h3>
                  <span className="text-[10px] font-mono text-zinc-500 shrink-0">
                    0{index + 1}
                  </span>
                </div>

                {feat.href ? (
                  <Link
                    href={feat.href}
                    className="group inline-flex items-center gap-1 text-[11px] text-zinc-300 hover:text-white transition-colors font-medium leading-snug"
                  >
                    <span>{feat.desc}</span>
                    <ArrowUpRight className="w-3 h-3 opacity-70 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
                  </Link>
                ) : (
                  <p className="text-[11px] text-zinc-400 font-medium leading-relaxed">
                    {feat.desc}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default DesktopPriority;
