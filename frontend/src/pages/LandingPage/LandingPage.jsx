import { useEffect } from "react";
import { HowItWorks } from "./HowItWorks.jsx";
import { LandingHero } from "./LandingHero.jsx";

export function LandingPage()
{
  useEffect(() =>
  {
    document.title = "Find the right roommate — L9aDar";
  }, []);

  return (
    <main className="mx-auto w-full max-w-356 px-4 sm:px-8 lg:px-14 pb-6 lg:pb-12">
      <LandingHero />
      <HowItWorks />
    </main>
  );
}
