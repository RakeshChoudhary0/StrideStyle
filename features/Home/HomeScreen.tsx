import React from "react";
import HeroSection from "./Sections/HeroSection";
import CategorySection from "./Sections/CategorySection";
import PrioritySection from "./Sections/PrioritySection";
import DealsSection from "./Sections/DealsSection";
import ArrivalsSection from "./Sections/ArrivalsSection";

function HomeScreen() {
  return (
    <div className="w-full  ">
      <HeroSection />
      <CategorySection />
      <PrioritySection />
      <DealsSection />
      <ArrivalsSection />
    </div>
  );
}

export default HomeScreen;
