import { useEffect } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "../../components/Button.jsx";
import { NextHomeSection } from "./NextHomeSection.jsx";
import { SetupLivingPreferences } from "./SetupLivingPreferences.jsx";
import { useProfileSetup } from "./useProfileSetup.js";
import { ProfileAvatar } from "../../components/ProfileAvatar.jsx";
export function ProfileSetupPage({ token, photo, onSaved })
{
  const { error, findRoommates } = useProfileSetup(token, onSaved);

  useEffect(() =>
  {
    document.title = "Profile setup — L9aDar";
  }, []);

  return (
    <div className="mx-auto grid w-full max-w-312 gap-10 bg-background px-6 py-10 sm:py-16 lg:grid-cols-[3fr_4fr] lg:gap-16 lg:py-24">
      <div className="min-w-0 lg:pt-12">
        <h1 className="font-display text-4xl sm:text-5xl xl:text-6xl leading-tight font-medium tracking-tight">
          Different people.<br />
          Shared spaces.<br />
          <em className="text-primary italic">Better living.</em>
        </h1>
        <p className="mt-5 max-w-xs text-lg text-foreground-secondary">
          Tell us what home looks like for you, so we can match you with the right roommates.
        </p>
      </div>

      <form className="grid min-w-0 content-start gap-6" onSubmit={findRoommates}>
        <div className="flex flex-col items-center gap-2">
          <ProfileAvatar photo={photo} className="size-20 rounded-full bg-background-secondary text-foreground" />

          <label className="relative text-sm font-medium text-primary has-focus-visible:outline-2 has-focus-visible:outline-primary">
            Add profile photo
            <input
              type="file"
              name="avatar"
              accept="image/png,image/jpeg"
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
          </label>
        </div>
        <NextHomeSection />
        <SetupLivingPreferences />
        {error && <p className="text-sm text-error" role="alert">{error}</p>}
        <Button
          type="submit"
          className="flex min-h-13 w-full cursor-pointer items-center justify-center gap-3 rounded-xl bg-primary px-4 font-semibold text-background hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary"
        >
          Find my roommates <ArrowRight className="size-5" />
        </Button>
      </form>
    </div>
  );
}
