import { useEffect, useState } from "react";
import {
  acceptedPhotoTypes,
  getProfile,
  maxHousingPhotos,
  photoFormatError,
  updateProfile,
  uploadHousingPhotos,
  uploadProfilePhoto,
} from "./profileApi.js";
import { profileFromServer, readProfileChanges } from "./profileForm.js";

function usePhotoPreview(photo)
{
  const [preview, setPreview] = useState(null);

  useEffect(() =>
  {
    if (!photo || typeof photo !== "object")
    {
      return;
    }

    const reader = new FileReader();
    reader.onload = () => setPreview({ photo, url: reader.result });
    reader.readAsDataURL(photo);
    return () => reader.abort();
  }, [photo]);

  if (typeof photo === "string")
  {
    return photo;
  }
  if (preview && preview.photo === photo)
  {
    return preview.url;
  }
  return "";
}

export function useMyProfile(session, onProfileSaved, id)
{
  const [token] = useState(() => localStorage.getItem("token"));
  const [savedTarget, setSavedTarget] = useState(null);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [photoError, setPhotoError] = useState("");

  let currentSaved = null;
  if (id)
  {
    if (savedTarget && savedTarget.id === id)
    {
      currentSaved = savedTarget;
    }
  }
  else if (session)
  {
    currentSaved = profileFromServer(session);
  }
  const editing = currentSaved !== null && draft !== null;
  let profile = currentSaved;
  if (editing)
  {
    profile = { ...currentSaved, ...draft };
  }
  let photo;
  if (profile !== null)
  {
    photo = profile.photo;
  }
  const profilePhoto = usePhotoPreview(photo);

  useEffect(() =>
  {
    if (!id)
    {
      return;
    }

    const controller = new AbortController();
    setSavedTarget(null);
    setDraft(null);
    setStatusMessage("");
    setPhotoError("");

    async function loadProfile()
    {
      try
      {
        if (!token)
        {
          throw new Error("Please sign in again to view your profile.");
        }
        const user = await getProfile(token, id, controller.signal);
        if (user.id !== id)
        {
          throw new Error("Could not load the requested user profile.");
        }
        if (!controller.signal.aborted && localStorage.getItem("token") === token)
        {
          setSavedTarget(profileFromServer(user));
        }
      }
      catch (error)
      {
        if (!controller.signal.aborted && localStorage.getItem("token") === token)
        {
          setStatusMessage(error.message);
        }
      }
    }

    loadProfile();
    return () => controller.abort();
  }, [token, id]);

  function update(name, value)
  {
    if (saving)
    {
      return;
    }
    setDraft((current) =>
    {
      if (!current)
      {
        return current;
      }

      const updated = { ...current };
      updated[name] = value;
      return updated;
    });
  }

  function updateField(event)
  {
    const field = event.currentTarget;
    const name = field.name;
    let value;
    if (field.type === "checkbox")
    {
      value = field.checked;
    }
    else
    {
      value = field.value;
    }
    update(name, value);
  }

  function choosePhoto(event)
  {
    const input = event.currentTarget;
    const [file] = input.files;
    input.value = "";
    if (!file || saving || id)
    {
      return;
    }

    if (!acceptedPhotoTypes.includes(file.type))
    {
      setPhotoError(photoFormatError);
      return;
    }

    setPhotoError("");
    setDraft((current) => ({ ...current, photo: file }));
    if (!editing)
    {
      setStatusMessage("");
    }
  }

  function startEditing(editHousing = false)
  {
    let nextDraft;
    if (editHousing)
    {
      nextDraft = { hasPlace: true };
    }
    else
    {
      nextDraft = {};
    }
    setDraft(nextDraft);
    setStatusMessage("");
  }

  function readHousingPhotos(form)
  {
    if (id || !profile.hasPlace)
    {
      return [];
    }

    const photos = form.elements.namedItem("housingPhotos").files;
    if (photos.length > maxHousingPhotos)
    {
      setStatusMessage("Select up to " + maxHousingPhotos + " housing photos.");
      return null;
    }
    return photos;
  }

  async function save(event)
  {
    event.preventDefault();
    if (!editing || saving)
    {
      return;
    }
    if (!token || localStorage.getItem("token") !== token)
    {
      setStatusMessage("Please sign in again to save your profile.");
      return;
    }

    const form = event.currentTarget;
    const housingPhotos = readHousingPhotos(form);
    if (housingPhotos === null)
    {
      return;
    }

    const changes = readProfileChanges(form, profile, currentSaved);
    if (changes === null)
    {
      return;
    }

    return saveChanges(changes, draft.photo, housingPhotos);
  }

  function applySavedProfile(user)
  {
    if (id)
    {
      setSavedTarget(profileFromServer(user));
    }
    else
    {
      onProfileSaved(user);
    }
  }

  async function saveChanges(changes, photo, housingPhotos)
  {
    const hasNewPhoto = !id && Boolean(photo);
    setSaving(true);
    setStatusMessage("");
    let detailsSaved = false;
    try
    {
      if (Object.keys(changes).length > 0)
      {
        const user = await updateProfile(token, changes, id);
        if (localStorage.getItem("token") !== token)
        {
          return;
        }
        if (id && user.id !== id)
        {
          throw new Error("The updated profile did not match the requested user.");
        }

        detailsSaved = true;
        applySavedProfile(user);
        if (hasNewPhoto)
        {
          setDraft({ photo });
        }
      }

      if (hasNewPhoto)
      {
        const user = await uploadProfilePhoto(token, photo);
        if (localStorage.getItem("token") !== token)
        {
          return;
        }
        applySavedProfile(user);
        if (housingPhotos.length)
        {
          detailsSaved = true;
          setDraft({});
        }
      }

      if (housingPhotos.length)
      {
        const user = await uploadHousingPhotos(token, housingPhotos);
        if (localStorage.getItem("token") !== token)
        {
          return;
        }
        applySavedProfile(user);
      }
      setStatusMessage("Changes saved");
      setPhotoError("");
      setDraft(null);
    }
    catch (error)
    {
      if (localStorage.getItem("token") !== token)
      {
        return;
      }
      if (detailsSaved)
      {
        setStatusMessage(
          "Profile details saved. Photo changes failed. " + (error.message || "Please try again."),
        );
      }
      else
      {
        setStatusMessage(error.message || "Changes could not be saved. Please try again.");
      }
    }
    finally
    {
      setSaving(false);
    }
  }

  function cancel()
  {
    setStatusMessage("");
    setPhotoError("");
    setDraft(null);
  }

  return {
    editing,
    saving,
    profile,
    profilePhoto,
    photoError,
    statusMessage,
    update,
    updateField,
    choosePhoto,
    startEditing,
    save,
    cancel,
  };
}
