"use client";

import React from "react";
import { ShieldCheck, Truck, Gem, RefreshCw, Headset } from "lucide-react";
import MobilePriority from "../Components/Priority/MobilePriority";
import DesktopPriority from "../Components/Priority/DesktopPriority";

interface FeatureItem {
  icon: React.ReactNode;
  title: string;
  desc: string;
  href?: string;
}

const TRUST_FEATURES: FeatureItem[] = [
  {
    icon: <Gem className="w-4 h-4 stroke-[1.75]" />,
    title: "PREMIUM FABRIC",
    desc: "320GSM+ heavy loopback cotton",
  },
  {
    icon: <Truck className="w-4 h-4 stroke-[1.75]" />,
    title: "EXPRESS DELIVERY",
    desc: "Dispatched within 24–48 hours",
  },
  {
    icon: <ShieldCheck className="w-4 h-4 stroke-[1.75]" />,
    title: "BUILT TO LAST",
    desc: "Reinforced structure & stitching",
  },
  {
    icon: <RefreshCw className="w-4 h-4 stroke-[1.75]" />,
    title: "EASY EXCHANGES",
    desc: "Hassle-free 7-day pickup window",
  },
  {
    icon: <Headset className="w-4 h-4 stroke-[1.75]" />,
    title: "24x7 SUPPORT",
    desc: "rakeshchoudhary1154@gmail.com",
    href: "mailto:rakeshchoudhary1154@gmail.com",
  },
];

const PrioritySection = () => {
  return (
    <section
      aria-label="Brand guarantees"
      className="w-full  text-zinc-950 select-none antialiased "
    >
      <div className="block md:hidden">
        <MobilePriority TRUST_FEATURES={TRUST_FEATURES} />
      </div>

      <div className="hidden md:block">
        <DesktopPriority TRUST_FEATURES={TRUST_FEATURES} />
      </div>
    </section>
  );
};

export default PrioritySection;

// const MobilePriority = () => {
//   return (
//     <div className="w-full px-4 py-8 bg-white border-t border-zinc-100">
//       <div className="mb-3">
//         <span className="text-[9px] font-bold tracking-[0.18em] uppercase text-zinc-400 block mb-0.5">
//           STANDARD OF CRAFT
//         </span>
//         <h2 className="text-xs font-black uppercase tracking-[0.16em] text-zinc-950 font-streethead">
//           THE STRIDE PROMISE
//         </h2>
//       </div>

//       <div className="w-full bg-zinc-50/80 rounded-2xl border border-zinc-200/80 divide-y divide-zinc-200/70 overflow-hidden">
//         {TRUST_FEATURES.map((feat, index) => {
//           const content = (
//             <div className="flex items-center gap-3.5 p-3.5">
//               <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-white border border-zinc-200 text-zinc-950 shrink-0">
//                 {feat.icon}
//               </div>

//               <div className="flex flex-col min-w-0">
//                 <span className="text-[11px] font-bold tracking-[0.12em] text-zinc-950 uppercase font-streethead">
//                   {feat.title}
//                 </span>
//                 <span className="text-[11px] text-zinc-500 font-medium truncate mt-0.5">
//                   {feat.desc}
//                 </span>
//               </div>
//             </div>
//           );

//           return feat.href ? (
//             <a
//               key={index}
//               href={feat.href}
//               className="block active:bg-zinc-100 transition-colors"
//             >
//               {content}
//             </a>
//           ) : (
//             <div key={index}>{content}</div>
//           );
//         })}
//       </div>
//     </div>
//   );
// };

// const DesktopPriority = () => {
//   return (
//     <div className="w-full bg-black max-w-[1440px] rounded-s mx-auto px-6 lg:px-12 py-10 ">
//       <div className="grid grid-cols-5 w-full divide-x divide-zinc-200">
//         {TRUST_FEATURES.map((feat, index) => (
//           <div
//             key={index}
//             className="flex items-start gap-3.5 px-5 first:pl-0 last:pr-0"
//           >
//             {/* Sharp Architectural Icon Frame */}
//             <div className="w-9 h-9 rounded-full bg-white border border-zinc-200 flex items-center justify-center text-zinc-950 shrink-0 mt-0.5">
//               {feat.icon}
//             </div>

//             {/* Left-Aligned Spec Typography */}
//             <div className="min-w-0">
//               <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-white font-streethead mb-1">
//                 {feat.title}
//               </h3>
//               {feat.href ? (
//                 <a
//                   href={feat.href}
//                   className="block text-[11px] text-zinc-200 hover:text-zinc-950 transition-colors font-medium truncate"
//                 >
//                   {feat.desc}
//                 </a>
//               ) : (
//                 <p className="text-[11px] text-zinc-500 font-medium leading-relaxed">
//                   {feat.desc}
//                 </p>
//               )}
//             </div>
//           </div>
//         ))}
//       </div>
//     </div>
//   );
// };
