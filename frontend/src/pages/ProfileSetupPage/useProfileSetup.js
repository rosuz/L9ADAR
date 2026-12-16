import { useRef, useState } from "react";
import { supportedPreferenceNames } from "../../profilePreferences.js";

export function useProfileSetup(token, onSaved)
{
  const submitting = useRef(false);
  const [error, setError] = useState("");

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
    for (let i = 0; i < supportedPreferenceNames.length; i++)
    {
      const name = supportedPreferenceNames[i];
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
      {
        const details = saved.details;
        let message;
        if (details !== null && details !== undefined)
        {
          const firstDetail = details[0];
          if (firstDetail !== null && firstDetail !== undefined)
          {
            message = firstDetail.message;
          }
        }
        setError(message || saved.error || "Could not save your profile.");
      }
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

  return { error, findRoommates };
}
