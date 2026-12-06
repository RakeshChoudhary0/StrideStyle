"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export interface TrustFeature {
  title: string;
  desc: string;
  icon: React.ReactNode;
  href?: string;
}

interface MobilePriorityProps {
  TRUST_FEATURES?: TrustFeature[];
}

const MobilePriority: React.FC<MobilePriorityProps> = ({
  TRUST_FEATURES = [],
}) => {
  if (!TRUST_FEATURES.length) return null;

  return (
    <section
      aria-label="The Stride Promise"
      className="w-full px-4 py-8 bg-white border-t border-zinc-200 antialiased"
    >
      <div className="max-w-md mx-auto">
        <div className="flex items-end justify-between mb-3.5">
          <div>
            <p className="text-[9px] font-bold tracking-[0.2em] uppercase text-zinc-400">
              Standard of Craft
            </p>
            <h2 className="text-sm font-black uppercase tracking-[0.12em] text-zinc-950 font-streethead mt-0.5">
              The Stride Promise
            </h2>
          </div>
          <span className="text-[10px] font-mono text-zinc-400">
            0{TRUST_FEATURES.length}
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          {TRUST_FEATURES.map((feat, index) => {
            const body = (
              <div className="flex items-center justify-between gap-1 p-3.5 rounded-xl bg-zinc-50 ">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-white border border-zinc-200 flex items-center justify-center text-zinc-950 shrink-0">
                    {feat.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-zinc-950 font-streethead truncate">
                        {feat.title}
                      </span>
                      <span className="text-[9px] font-mono text-zinc-400 shrink-0">
                        0{index + 1}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-500 leading-snug mt-0.5 break-words">
                      {feat.desc}
                    </p>
                  </div>
                </div>

                {feat.href && (
                  <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                )}
              </div>
            );

            return feat.href ? (
              <Link
                key={feat.title || index}
                href={feat.href}
                className="block rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 active:bg-zinc-100 transition-colors"
              >
                {body}
              </Link>
            ) : (
              <div key={feat.title || index}>{body}</div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default MobilePriority;
