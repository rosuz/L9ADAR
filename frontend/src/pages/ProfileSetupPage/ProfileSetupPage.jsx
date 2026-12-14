import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "../../components/Button.jsx";
import { NextHomeSection } from "./NextHomeSection.jsx";
import { SetupLivingPreferences, supportedPreferenceNames } from "./SetupLivingPreferences.jsx";

export function ProfileSetupPage({ token, onSaved })
{
  const submitting = useRef(false);
  const [error, setError] = useState("");

  useEffect(() =>
  {
    document.title = "Profile setup — L9aDar";
  }, []);

  async function findRoommates(event)
  {
    event.preventDefault();
    if (submitting.current)
      return;
    if (!token || localStorage.getItem("token") !== token)
    {
      setError("Your session has expired. Log out and sign in again.");
      return;
    }

    const form = new FormData(event.currentTarget);
    const hasPlace = form.get("housingSituation") === "found";
    const profile = {
      city: form.get("city"),
      profession: form.get("occupation"),
      hasPlace,
    };
    if (!hasPlace)
    {
      profile.budget = form.get("budget");
      profile.moveInDate = form.get("moveInDate");
    }

    const preferences = {};
    for (const name of supportedPreferenceNames)
    {
      const value = form.get(name);
      if (value)
        preferences[name] = value;
    }
    if (Object.keys(preferences).length)
      profile.preferences = preferences;

    submitting.current = true;
    setError("");
    try
    {
      const response = await fetch("/api/users/me", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(profile),
      });
      const saved = await response.json();
      if (localStorage.getItem("token") !== token)
        return;
      if (response.ok)
        onSaved(saved);
      else if (response.status === 401)
        setError("Your session has expired. Log out and sign in again.");
      else
        setError(saved.details?.[0]?.message || saved.error || "Could not save your profile.");
    }
    catch
    {
      if (localStorage.getItem("token") === token)
        setError("Could not save your profile. Please try again.");
    }
    finally
    {
      submitting.current = false;
    }
  }

  return (
    <div className="mx-auto grid w-full max-w-312 gap-10 bg-background px-6 py-10 sm:py-16 lg:grid-cols-[minmax(0,.85fr)_minmax(0,1.15fr)] lg:gap-16 lg:py-24">
      <div className="min-w-0 lg:pt-12">
        <h1 className="font-display text-4xl sm:text-5xl xl:text-6xl leading-tight font-medium tracking-tight">
          Different people.<br />
          Shared spaces.<br />
          <em className="text-primary italic">Better living.</em>
        </h1>
        <p className="mt-5 max-w-[35ch] text-lg leading-relaxed text-foreground-secondary">
          Tell us what home looks like for you, so we can match you with the right roommates.
        </p>
      </div>

      <form className="grid min-w-0 content-start gap-6" onSubmit={findRoommates}>
        <NextHomeSection />
        <SetupLivingPreferences />
        {error && <p className="text-sm text-error" role="alert">{error}</p>}
        <Button
          type="submit"
          className="flex min-h-13 w-full cursor-pointer items-center justify-center gap-3 rounded-xl bg-primary px-4 font-semibold text-background hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Find my roommates <ArrowRight className="size-5" />
        </Button>
      </form>
    </div>
  );
}
