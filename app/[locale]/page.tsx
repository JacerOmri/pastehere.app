import { Suspense } from "react";
import { HeroSection } from "@/components/hero-section";
import { HomeFooter } from "@/instance/home-footer";

export default function Home() {
  return (
    <div className="relative flex min-h-screen flex-col bg-bg">
      {/* The hero keeps its single-screen framing; a deployment's footer, if it
          has one, sits below the fold. */}
      <div className="relative h-screen overflow-hidden">
        <Suspense fallback={null}>
          <HeroSection />
        </Suspense>
      </div>
      <HomeFooter />
    </div>
  );
}
