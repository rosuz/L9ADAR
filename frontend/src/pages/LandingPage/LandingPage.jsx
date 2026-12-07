import { useEffect } from "react";
import { housingEditPath, onboardingPaths } from "../../onboarding.js";
import { HowItWorks } from "./HowItWorks.jsx";
import { LandingHero } from "./LandingHero.jsx";

export function LandingPage({ member }) {
  let housingPath;

  if (member) {
    housingPath = housingEditPath;
  } else {
    housingPath = `${onboardingPaths.signup}?housing=found`;
  }

  useEffect(() => {
    document.title = "Find the right roommate — L9aDar";
  }, []);

  return (
    <div className="pb-[clamp(1.5rem,3vw,3rem)]">
      <main className="mx-auto w-[min(calc(100%_-_clamp(2rem,11vw,10rem)),82rem)] max-[601px]:w-[calc(100%_-_2rem)]">
        <LandingHero housingPath={housingPath} />
        <HowItWorks />
      </main>
    </div>
  );
}
