"use client";

import React from "react";
import MobileHero from "../Components/Hero/MobileHero";
import DesktopHero from "../Components/Hero/DesktopHero";

const HeroSection = () => {
  return (
    <section
      aria-label="Featured collection"
      className="w-full h-full bg-white text-zinc-950 antialiased"
    >
      <div className="block md:hidden w-full">
        <MobileHero />
      </div>

      <div className="hidden md:block w-full">
        <DesktopHero />
      </div>
    </section>
  );
};

export default HeroSection;
