import { useRef, useState } from "react";
import { supportedPreferenceNames } from "../../profilePreferences.js";
import { maxHousingPhotos, uploadHousingPhotos } from "../MyProfile/profileApi.js";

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
      age: form.get("age"),
      gender: form.get("gender"),
      city: form.get("city"),
      profession: form.get("occupation"),
      hasPlace,
    };
    let housingPhotos = [];
    if (hasPlace)
    {
      housingPhotos = event.currentTarget.elements.namedItem("housingPhotos").files;
      if (housingPhotos.length > maxHousingPhotos)
      {
        setError(`Select up to ${maxHousingPhotos} housing photos.`);
        return;
      }
      profile.rent = form.get("rent");
      profile.availableFrom = form.get("availableFrom");
      profile.neighborhood = form.get("neighborhood");
      if (profile.neighborhood && !profile.neighborhood.trim())
      {
        setError("Enter a neighborhood.");
        return;
      }
      profile.currentResidents = form.get("currentResidents");
      profile.availableSpots = form.get("availableSpots");
    }
    else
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
      let saved = await response.json();
      if (localStorage.getItem("token") !== token)
        return;
      if (response.ok)
      {
        if (housingPhotos.length)
        {
          saved = await uploadHousingPhotos(token, housingPhotos);
          if (localStorage.getItem("token") !== token)
          {
            return;
          }
        }
        onSaved(saved);
      }
      else if (response.status === 401)
        setError("Your session has expired. Log out and sign in again.");
      else
      {
        const details = saved.details;
        let message;
        if (Array.isArray(details) && details.length > 0)
        {
          message = details[0].message;
        }
        setError(message || saved.error || "Could not save your profile.");
      }
    }
    catch (error)
    {
      if (localStorage.getItem("token") === token)
      {
        setError(error.message || "Could not save your profile. Please try again.");
      }
    }
    finally
    {
      submitting.current = false;
    }
  }

  return { error, findRoommates };
}
