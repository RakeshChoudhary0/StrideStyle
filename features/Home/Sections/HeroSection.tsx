// "use client";

// import React from "react";
// import MobileHero from "../Components/Hero/MobileHero";
// import DesktopHero from "../Components/Hero/DesktopHero";

// const HeroSection = () => {
//   return (
//     <section
//       aria-label="Featured collection"
//       className="w-full h-full bg-white text-zinc-950 antialiased"
//     >
//       <div className="block md:hidden w-full">
//         <MobileHero />
//       </div>

//       <div className="hidden md:block w-full">
//         <DesktopHero />
//       </div>
//     </section>
//   );
// };

// export default HeroSection;

"use client";

import React, { useSyncExternalStore } from "react";
import MobileHero from "../Components/Hero/MobileHero";
import DesktopHero from "../Components/Hero/DesktopHero";

const MOBILE_QUERY = "(max-width: 767px)"; // aligns with Tailwind's `md` (768px)

function subscribe(callback: () => void) {
  const mql = window.matchMedia(MOBILE_QUERY);
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getSnapshot() {
  return window.matchMedia(MOBILE_QUERY).matches;
}

function getServerSnapshot() {
  return false; // default SSR assumption
}

const HeroSection = () => {
  const isMobile = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  return (
    <section
      aria-label="Featured collection"
      className="w-full h-full bg-white text-zinc-950 antialiased"
    >
      {isMobile ? <MobileHero /> : <DesktopHero />}
    </section>
  );
};

export default HeroSection;
