import { supportedPreferenceNames } from "../../profilePreferences.js";

export function profileFromServer({
  name, updatedAt, avatar, city, profession, hasPlace, budget, moveInDate, bio, languages,
  preferences, rent, availableFrom, neighborhood, currentResidents, availableSpots,
})
{
  if (city === null)
  {
    city = "";
  }
  if (profession === null)
  {
    profession = "";
  }
  let formattedBudget;
  if (budget === null)
  {
    formattedBudget = "";
  }
  else
  {
    formattedBudget = String(budget);
  }
  let formattedRent;
  if (rent === null || rent === undefined)
  {
    formattedRent = "";
  }
  else
  {
    formattedRent = String(rent);
  }
  if (moveInDate === null)
  {
    moveInDate = "";
  }
  else
  {
    moveInDate = moveInDate.slice(0, 10);
  }
  if (availableFrom === null || availableFrom === undefined)
  {
    availableFrom = "";
  }
  else
  {
    availableFrom = availableFrom.slice(0, 10);
  }
  if (neighborhood === null)
  {
    neighborhood = "";
  }
  if (currentResidents === null)
  {
    currentResidents = "";
  }
  else
  {
    currentResidents = String(currentResidents);
  }
  if (availableSpots === null)
  {
    availableSpots = "";
  }
  else
  {
    availableSpots = String(availableSpots);
  }
  if (bio === null)
  {
    bio = "";
  }

  return {
    name, updatedAt, hasPlace, languages,
    photo: avatar,
    city,
    profession,
    budget: formattedBudget,
    moveInDate,
    rent: formattedRent,
    availableFrom,
    neighborhood,
    currentResidents,
    availableSpots,
    bio,
    ...preferences,
  };
}

export function readProfileChanges(form, profile, saved)
{
  if (!form.elements.namedItem("gender").reportValidity())
    return null;

  const values = new FormData(form);
  const fields = ["city", "profession", "bio"];
  if (profile.hasPlace)
    fields.push("rent", "availableFrom", "neighborhood", "currentResidents", "availableSpots");
  else
    fields.push("budget", "moveInDate");

  const changes = {};
  if (profile.hasPlace !== saved.hasPlace)
    changes.hasPlace = profile.hasPlace;
  if (profile.languages !== saved.languages)
    changes.languages = profile.languages;

  for (let i = 0; i < fields.length; i++)
  {
    const name = fields[i];
    const field = form.elements.namedItem(name);
    const value = values.get(name);
    const changed = value !== saved[name];
    if ((field.required || changed) && !field.reportValidity())
      return null;
    if (changed)
      changes[name] = value;
  }

  const preferences = {};
  let preferencesChanged = false;
  for (let i = 0; i < supportedPreferenceNames.length; i++)
  {
    const name = supportedPreferenceNames[i];
    if (!form.elements.namedItem(name).reportValidity())
      return null;

    const value = values.get(name);
    preferences[name] = value;
    if (value !== saved[name])
      preferencesChanged = true;
  }
  if (preferencesChanged)
    changes.preferences = preferences;

  return changes;
}
