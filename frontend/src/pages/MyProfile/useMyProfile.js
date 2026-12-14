import { useEffect, useState } from "react";
import { supportedPreferenceNames } from "../ProfileSetupPage/SetupLivingPreferences.jsx";
import { getProfile, updateProfile, uploadProfilePhoto } from "./profileApi.js";

function profileFromServer({ name, updatedAt, avatar, city, profession, hasPlace, budget, moveInDate, bio, languages, preferences })
{
  return {
    name, updatedAt, hasPlace, languages,
    photo: avatar === "/media/default-avatar.png" ? "" : avatar,
    city: city ?? "",
    profession: profession ?? "",
    budget: budget == null ? "" : String(budget),
    moveInDate: moveInDate?.slice(0, 10) ?? "",
    bio: bio ?? "",
    ...preferences,
  };
}

function usePhotoPreview(photo)
{
  const [preview, setPreview] = useState(null);

  useEffect(() =>
  {
    if (!(photo instanceof File))
      return;

    const reader = new FileReader();
    reader.onload = () => setPreview({ photo, url: reader.result });
    reader.readAsDataURL(photo);
    return () => reader.abort();
  }, [photo]);

  if (typeof photo === "string")
    return photo;
  return preview && preview.photo === photo ? preview.url : "";
}

export function useMyProfile(email)
{
  const [token] = useState(() => localStorage.getItem("token"));
  const [saved, setSaved] = useState(null);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  const editing = draft !== null;
  const profile = editing ? { ...saved, ...draft } : saved;
  const profilePhoto = usePhotoPreview(profile?.photo);

  useEffect(() =>
  {
    const controller = new AbortController();

    async function loadProfile()
    {
      try
      {
        if (!token)
          throw new Error("Please sign in again to view your profile.");
        const user = await getProfile(token, controller.signal);
        if (user.email !== email)
          throw new Error("Your session has changed. Reload the page to view your profile.");
        if (!controller.signal.aborted && localStorage.getItem("token") === token)
          setSaved(profileFromServer(user));
      }
      catch (error)
      {
        if (!controller.signal.aborted && localStorage.getItem("token") === token)
          setStatusMessage(error.message);
      }
    }

    loadProfile();
    return () => controller.abort();
  }, [email, token]);

  function update(name, value)
  {
    if (saving)
      return;
    setDraft((current) => current && { ...current, [name]: value });
  }

  function updateField(event)
  {
    const field = event.currentTarget;
    update(field.name, field.type === "checkbox" ? field.checked : field.value);
  }

  function choosePhoto(event)
  {
    const input = event.currentTarget;
    const [file] = input.files;
    if (file)
      update("photo", file);
    input.value = "";
  }

  function startEditing(editHousing = false)
  {
    setDraft(editHousing ? { hasPlace: true } : {});
    setStatusMessage("");
  }

  async function save(event)
  {
    event.preventDefault();
    if (!editing || saving)
      return;
    if (!token || localStorage.getItem("token") !== token)
    {
      setStatusMessage("Please sign in again to save your profile.");
      return;
    }

    const form = event.currentTarget;
    const values = new FormData(form);
    const fields = ["city", "profession", "bio"];
    if (!profile.hasPlace)
      fields.push("budget", "moveInDate");

    const changes = {};
    if (profile.hasPlace !== saved.hasPlace)
      changes.hasPlace = profile.hasPlace;
    if (profile.languages !== saved.languages)
      changes.languages = profile.languages;

    for (const name of fields)
    {
      const value = values.get(name);
      const changed = value !== saved[name];
      const newlyRequired = saved.hasPlace && (name === "budget" || name === "moveInDate");
      if ((changed || newlyRequired) && !form.elements.namedItem(name).reportValidity())
        return;
      if (changed)
        changes[name] = value;
    }

    const preferences = {};
    for (const name of supportedPreferenceNames)
    {
      const value = values.get(name);
      if (value !== (saved[name] ?? ""))
        preferences[name] = value || null;
    }
    if (Object.keys(preferences).length)
      changes.preferences = preferences;

    const photo = draft.photo;
    setSaving(true);
    setStatusMessage("");
    let detailsSaved = false;
    try
    {
      if (Object.keys(changes).length)
      {
        const user = await updateProfile(token, changes);
        if (localStorage.getItem("token") !== token)
          return;

        detailsSaved = true;
        setSaved(profileFromServer(user));
        if (photo instanceof File)
          setDraft({ photo });
      }

      if (photo instanceof File)
      {
        const user = await uploadProfilePhoto(token, photo);
        if (localStorage.getItem("token") !== token)
          return;
        setSaved(profileFromServer(user));
      }

      setStatusMessage("Changes saved");
      setDraft(null);
    }
    catch (error)
    {
      if (localStorage.getItem("token") !== token)
        return;
      if (detailsSaved)
        setStatusMessage("Profile details saved. Photo upload failed. " + (error.message || "Please try again."));
      else
        setStatusMessage(error.message || "Changes could not be saved. Please try again.");
    }
    finally
    {
      setSaving(false);
    }
  }

  function cancel()
  {
    setStatusMessage("");
    setDraft(null);
  }

  return {
    editing,
    saving,
    profile,
    profilePhoto,
    statusMessage,
    update,
    updateField,
    choosePhoto,
    startEditing,
    save,
    cancel,
  };
}
