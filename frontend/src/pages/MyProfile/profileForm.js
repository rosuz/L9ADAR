import { supportedPreferenceNames } from "../../profilePreferences.js";

function inputValue(value)
{
  if (value === null || value === undefined)
  {
    return "";
  }
  return value;
}

export function profileFromServer(user)
{
  const profile = {};

  profile.id = user.id;
  profile.name = user.name;
  profile.hasPlace = user.hasPlace;
  profile.languages = user.languages;
  profile.photo = user.avatar;
  profile.age = user.age;
  profile.city = user.city;
  profile.housingPhotos = user.housingPhoto;
  profile.roomType = inputValue(user.roomType);

  profile.gender = inputValue(user.gender);
  profile.profession = inputValue(user.profession);
  profile.budget = inputValue(user.budget);
  profile.rent = inputValue(user.rent);
  profile.neighborhood = inputValue(user.neighborhood);
  profile.currentResidents = inputValue(user.currentResidents);
  profile.availableSpots = inputValue(user.availableSpots);
  profile.housingDescription = inputValue(user.housingDescription);
  profile.bio = inputValue(user.bio);

  profile.moveInDate = inputValue(user.moveInDate).slice(0, 10);
  profile.availableFrom = inputValue(user.availableFrom).slice(0, 10);

  const preferences = user.preferences;

  if (preferences)
  {
    profile.cleanliness = preferences.cleanliness;
    profile.sociability = preferences.sociability;
    profile.atmosphere = preferences.atmosphere;
    profile.smoking = preferences.smoking;
    profile.guests = preferences.guests;
    profile.pets = preferences.pets;
  }

  return profile;
}

export function readProfileChanges(form, profile, saved)
{
  const values = new FormData(form);
  const fields = ["age", "gender", "city", "profession", "bio"];
  if (profile.hasPlace)
  {
    fields.push("roomType", "rent", "availableFrom", "neighborhood", "currentResidents", "availableSpots", "housingDescription");
  }
  else
  {
    fields.push("budget", "moveInDate");
  }

  const changes = {};
  if (profile.hasPlace !== saved.hasPlace)
  {
    changes.hasPlace = profile.hasPlace;
  }
  if (profile.languages !== saved.languages)
  {
    changes.languages = profile.languages;
  }

  for (let i = 0; i < fields.length; i++)
  {
    const name = fields[i];
    const field = form.elements.namedItem(name);
    let value = values.get(name);
    if (name === "neighborhood")
    {
      value = value.trim();
    }
    // FormData returns strings even for number inputs
    const changed = value !== String(saved[name]);
    if (changed || field.required || field.validity.badInput)
    {
      if (!field.reportValidity())
      {
        return null;
      }
    }
    if (changed)
    {
      changes[name] = value;
    }
  }

  const preferences = {};
  let preferencesChanged = false;
  for (let i = 0; i < supportedPreferenceNames.length; i++)
  {
    const name = supportedPreferenceNames[i];
    if (!form.elements.namedItem(name).reportValidity())
    {
      return null;
    }

    const value = values.get(name);
    preferences[name] = value;
    if (value !== saved[name])
    {
      preferencesChanged = true;
    }
  }
  if (preferencesChanged)
  {
    changes.preferences = preferences;
  }

  return changes;
}
