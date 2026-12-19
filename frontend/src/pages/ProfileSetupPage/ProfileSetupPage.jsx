import { useEffect, useState } from "react";
import { ArrowRight, House, Search } from "lucide-react";
import { Button } from "../../components/Button.jsx";
import { FormField } from "../../components/FormField/FormField.jsx";
import { HousingFields } from "./HousingFields.jsx";
import { SetupLivingPreferences } from "./SetupLivingPreferences.jsx";
import { useProfileSetup } from "./useProfileSetup.js";
import { ProfileAvatar } from "../../components/ProfileAvatar.jsx";
export function ProfileSetupPage({ token, photo, onSaved })
{
  const { error, findRoommates } = useProfileSetup(token, onSaved);
  const [housingSituation, setHousingSituation] = useState("looking");
  const hasPlace = housingSituation === "found";

  useEffect(() =>
  {
    document.title = "Profile setup — L9aDar";
  }, []);

  return (
    <div
      className="mx-auto grid w-full max-w-312 gap-10 bg-background px-6 py-10 sm:py-16 lg:grid-cols-[3fr_4fr] lg:gap-16 lg:py-24"
    >
      <div className="min-w-0 lg:pt-12">
        <h1
          className="font-display text-4xl sm:text-5xl xl:text-6xl leading-tight font-medium tracking-tight"
        >
          Different people.<br />
          Shared spaces.<br />
          <em className="text-primary italic">Better living.</em>
        </h1>
        <p className="mt-5 max-w-xs text-lg text-foreground-secondary">
          Tell us what home looks like for you, so we can match you with the right roommates.
        </p>
      </div>

      <form
        className="grid min-w-0 content-start gap-6"
        onSubmit={findRoommates}
      >
        <div className="flex flex-col items-center gap-2">
          <ProfileAvatar
            photo={photo}
            className="size-20 rounded-full bg-background-secondary text-foreground"
          />

          <label
            className="relative text-sm font-medium text-primary has-focus-visible:outline-2 has-focus-visible:outline-primary"
          >
            Add profile photo
            <input
              type="file"
              name="avatar"
              accept="image/png,image/jpeg"
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
          </label>
        </div>
        <div className="grid min-w-0 gap-4">
          <fieldset
            aria-label="Housing situation"
            className="grid min-w-0 grid-cols-1 gap-2 min-[401px]:grid-cols-2"
          >
            <label
              className="relative flex min-h-13 items-center justify-center gap-2 rounded-xl border border-line px-3 text-center text-sm font-semibold has-checked:border-primary has-checked:bg-primary has-checked:text-background has-focus-visible:outline-2 has-focus-visible:outline-primary"
            >
              <input
                type="radio"
                name="housingSituation"
                value="looking"
                className="absolute inset-0 size-full cursor-pointer opacity-0"
                checked={!hasPlace}
                onChange={() => setHousingSituation("looking")}
              />
              <Search className="size-5 shrink-0" />
              Looking for a place
            </label>
            <label
              className="relative flex min-h-13 items-center justify-center gap-2 rounded-xl border border-line px-3 text-center text-sm font-semibold has-checked:border-primary has-checked:bg-primary has-checked:text-background has-focus-visible:outline-2 has-focus-visible:outline-primary"
            >
              <input
                type="radio"
                name="housingSituation"
                value="found"
                className="absolute inset-0 size-full cursor-pointer opacity-0"
                checked={hasPlace}
                onChange={() => setHousingSituation("found")}
              />
              <House className="size-5 shrink-0" />
              I have a place
            </label>
          </fieldset>

          <div className="grid items-end gap-3 sm:grid-cols-2">
            <FormField
              name="age"
              label="Age"
              type="number"
              min="16"
              max="120"
              step="1"
            />
            <FormField
              name="gender"
              label="Gender"
              element="select"
              defaultValue=""
              required={false}
            >
              <option value="" disabled hidden>Select a gender</option>
              <option>Male</option>
              <option>Female</option>
            </FormField>
          </div>

          <section className="grid min-w-0 gap-3">
            {hasPlace && (
              <>
                <h2 className="border-t border-line pt-4 text-xl font-bold">
                  Housing offer
                </h2>
                <FormField
                  name="roomType"
                  label="Room type"
                  element="select"
                  defaultValue=""
                  required={false}
                >
                  <option value="" disabled hidden>Select a room type</option>
                  <option>Private room</option>
                  <option>Shared room</option>
                </FormField>
              </>
            )}
            <HousingFields hasPlace={hasPlace} />
          </section>
        </div>
        <SetupLivingPreferences />
        {error &&
          <p
            className="text-sm text-error"
            role="alert"
          >
            {error}
          </p>
        }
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
