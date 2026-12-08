import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { onboardingPaths } from "../../onboarding.js";

export function LandingHero({ housingPath })
{
  return (
    <section
      className="grid grid-cols-[minmax(0,3fr)_minmax(0,5fr)] items-center gap-[clamp(1.75rem,3vw,3.25rem)] py-[clamp(2rem,3.5vw,3.5rem)] max-[801px]:grid-cols-1"
      aria-labelledby="landing-title"
    >
      <div>
        <h1
          id="landing-title"
          className="font-display text-[clamp(2.25rem,4.2vw,3.75rem)] leading-[1.08] font-medium tracking-[-.045em]"
        >
          Find the right{" "}
          <em className="block text-primary italic">roommate.</em>
        </h1>

        <p className="mt-4 max-w-[36ch] text-[clamp(1rem,1.35vw,1.125rem)] leading-relaxed text-pretty text-foreground-secondary">
          Find a roommate for your place or look for a new home together.
        </p>

        <div className="mt-6 grid justify-items-start gap-2">
          <Link
            className="inline-flex min-h-12 items-center gap-4 rounded-xl bg-primary px-5 py-3 font-semibold text-background transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary motion-reduce:transition-none"
            to={onboardingPaths.roommates}
          >
            Explore roommates{" "}
            <ArrowRight
              className="size-[1.2em] shrink-0 stroke-[1.8]"
              aria-hidden="true"
            />
          </Link>
          <Link
            className="inline-flex min-h-11 items-center text-sm font-medium text-foreground-secondary underline decoration-accent underline-offset-4 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary"
            to={housingPath}
          >
            Already have a place to share?
          </Link>
        </div>
      </div>

      <img
        className="block aspect-[1.63] w-full rounded-3xl bg-background-secondary object-cover max-[801px]:aspect-[2/1]"
        src="/images/l9adar-shared-home.webp"
        alt=""
        fetchPriority="high"
      />
    </section>
  );
}
