import { supportedPreferenceNames } from "../../profilePreferences.js";

export function profileFromServer({ name, updatedAt, avatar, city, profession, hasPlace, budget, moveInDate, bio, languages, preferences })
{
  if (city === null || city === undefined)
  {
    city = "";
  }
  if (profession === null || profession === undefined)
  {
    profession = "";
  }
  let formattedBudget;
  if (budget === null || budget === undefined)
  {
    formattedBudget = "";
  }
  else
  {
    formattedBudget = String(budget);
  }
  if (moveInDate !== null && moveInDate !== undefined)
  {
    moveInDate = moveInDate.slice(0, 10);
  }
  if (moveInDate === null || moveInDate === undefined)
  {
    moveInDate = "";
  }
  if (bio === null || bio === undefined)
  {
    bio = "";
  }

  if (avatar === "/media/default-avatar.png")
  {
    avatar = "";
  }

  return {
    name, updatedAt, hasPlace, languages,
    photo: avatar,
    city,
    profession,
    budget: formattedBudget,
    moveInDate,
    bio,
    ...preferences,
  };
}

export function readProfileChanges(form, profile, saved)
{
  const values = new FormData(form);
  const fields = ["city", "profession", "bio"];
  if (!profile.hasPlace)
    fields.push("budget", "moveInDate");

  const changes = {};
  if (profile.hasPlace !== saved.hasPlace)
    changes.hasPlace = profile.hasPlace;
  if (profile.languages !== saved.languages)
    changes.languages = profile.languages;

  for (let i = 0; i < fields.length; i++)
  {
    const name = fields[i];
    const value = values.get(name);
    const changed = value !== saved[name];
    const newlyRequired = saved.hasPlace && (name === "budget" || name === "moveInDate");
    if ((changed || newlyRequired) && !form.elements.namedItem(name).reportValidity())
      return null;
    if (changed)
      changes[name] = value;
  }

  const preferences = {};
  for (let i = 0; i < supportedPreferenceNames.length; i++)
  {
    const name = supportedPreferenceNames[i];
    const value = values.get(name);
    let savedValue = saved[name];
    if (savedValue === null || savedValue === undefined)
    {
      savedValue = "";
    }
    if (value !== savedValue)
      preferences[name] = value || null;
  }
  if (Object.keys(preferences).length)
    changes.preferences = preferences;

  return changes;
}
