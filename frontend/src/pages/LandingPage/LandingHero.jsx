import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { onboardingPaths } from "../../onboarding.js";

export function LandingHero()
{
  return (
    <section className="grid items-center gap-8 py-8 md:grid-cols-[minmax(0,3fr)_minmax(0,5fr)] lg:gap-12 lg:py-12">
      <div>
        <h1 className="font-display text-4xl leading-none lg:text-5xl xl:text-6xl font-medium tracking-tight">
          Find your roommate,{" "}
          <em className="block text-primary italic">then find your home.
          </em>
        </h1>

        <p className="mt-4 max-w-xs lg:text-lg leading-relaxed text-foreground-secondary">
          Meet people in your city who fit your lifestyle and budget. Neither of you needs a place yet.
        </p>

        <Link
          className="mt-6 flex min-h-12 w-fit items-center gap-4 rounded-xl bg-primary px-5 py-3 font-semibold text-background hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary"
          to={onboardingPaths.roommates}
        >
          Explore roommates{" "}
          <ArrowRight className="size-5 shrink-0" />
        </Link>
      </div>

      <img
        className="aspect-video w-full rounded-3xl bg-background-secondary object-cover max-md:aspect-2/1"
        src="/images/l9adar-shared-home.webp"
        alt="Roommates in a shared home"
      />
    </section>
  );
}
