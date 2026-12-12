import { useEffect } from "react";
import { ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "../../components/Button.jsx";
import { onboardingPaths } from "../../onboarding.js";
import { NextHomeSection } from "./NextHomeSection.jsx";
import { SetupLivingPreferences } from "./SetupLivingPreferences.jsx";

export function ProfileSetupPage()
{
  const navigate = useNavigate();

  useEffect(() =>
  {
    document.title = "Profile setup — L9aDar";
  }, []);

  function findRoommates(event)
  {
    event.preventDefault();
    navigate(onboardingPaths.roommates);
  }

  return (
    <main className="mx-auto grid w-[min(calc(100%_-_3rem),75rem)] grid-cols-1 gap-10 bg-background py-[clamp(2.5rem,8vw,6rem)] min-[901px]:grid-cols-[minmax(0,.85fr)_minmax(0,1.15fr)] min-[901px]:gap-[clamp(2.5rem,5vw,5rem)]">
      <div className="min-w-0 min-[801px]:pt-12">
        <h1 className="font-display text-[clamp(2.35rem,5vw,4rem)] leading-[1.12] font-medium tracking-[-.04em]">
          Different people.<br />
          Shared spaces.<br />
          <em className="text-primary italic">Better living.</em>
        </h1>
        <p className="mt-5 max-w-[35ch] text-[1.1rem] leading-relaxed text-foreground-secondary">
          Tell us what home looks like for you, so we can match you with the right roommates.
        </p>
      </div>

      <form className="grid min-w-0 content-start gap-6" onSubmit={findRoommates}>
        <NextHomeSection />
        <SetupLivingPreferences />
        <Button
          type="submit"
          className="flex min-h-13 w-full cursor-pointer items-center justify-center gap-3 rounded-[.8rem] bg-primary px-4 font-semibold text-background hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Find my roommates <ArrowRight className="size-5" aria-hidden="true" />
        </Button>
      </form>
    </main>
  );
}
