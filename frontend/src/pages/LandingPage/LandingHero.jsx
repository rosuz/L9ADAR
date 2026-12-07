import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../../components/Button.jsx";
import { onboardingPaths } from "../../onboarding.js";

export function LandingHero({ housingPath }) {
  return (
    <section
      className="grid grid-cols-[minmax(0,3fr)_minmax(0,5fr)] items-center gap-[clamp(1.75rem,3vw,3.25rem)] py-[clamp(2rem,3.5vw,3.5rem)] max-[801px]:grid-cols-1"
      aria-labelledby="landing-title"
    >
      <div>
        {/* 2. Titre */}
        <h1
          id="landing-title"
          className="text-[clamp(2rem,3.5vw,3rem)] leading-[1.08] font-bold tracking-[-.04em]"
        >
          Find the right roommate.
        </h1>

        {/* 3. Paragraphe */}
        <p className="mt-[clamp(1rem,1.8vw,1.75rem)] max-w-[42ch] text-[1rem] leading-[1.45] text-[#46504a]">
          Meet someone to look for a home with, or find a roommate for the place
          you already have.
        </p>

        {/* 4. Liens l Roommates w logement */}
        <div className="mt-[clamp(1.25rem,2.75vw,2.5rem)] grid justify-items-start gap-[clamp(.65rem,1.6vw,1.5rem)]">
          <Button
            className="inline-flex min-h-12 items-center gap-3 rounded-2xl bg-[#164737] px-[clamp(1.15rem,2.25vw,2.15rem)] py-[clamp(.7rem,1vw,1rem)] text-[1rem] font-semibold text-white hover:bg-[#244b3c] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#164737]"
            to={onboardingPaths.roommates}
          >
            Explore roommates{" "}
            <ArrowRight
              className="size-[1.2em] shrink-0 stroke-[1.8]"
              aria-hidden="true"
            />
          </Button>
          <Link
            className="inline-flex min-h-11 items-center text-[1rem] font-semibold underline underline-offset-[.22em] hover:text-[#164737] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#164737]"
            to={housingPath}
          >
            Already have a place to share?
          </Link>
        </div>
      </div>

      {/* 5. Blassa dyal tswira */}
      <div
        className="aspect-[1.63] rounded-3xl border border-[#d4e4da] bg-[#eaf0e5] max-[801px]:aspect-[2/1]"
        aria-hidden="true"
      />
    </section>
  );
}
