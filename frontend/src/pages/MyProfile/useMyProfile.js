import { useEffect, useState } from "react";
import { readDraft, saveDraft } from "../../sessionStorage.js";

const emptyProfile = {
  photo: null,
  gender: "",
  bio: "",
  dailyActivity: "",
  languages: [],
  sharesPlace: false,
  city: "",
  neighborhood: "",
  rent: "",
  description: "",
  housingPhoto: null,
};

function usePhotoPreview(photo)
{
  const [preview, setPreview] = useState(null);

  useEffect(() =>
  {
    if (!(photo instanceof File))
      return;

    const url = URL.createObjectURL(photo);
    setPreview({
      photo,
      url,
    });
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  if (typeof photo === "string")
    return photo;
  if (photo && preview?.photo === photo)
    return preview.url;
  return "";
}

function photoForStorage(photo)
{
  if (!(photo instanceof File))
    return photo;

  // Session storage needs a string that still works after a reload.
  return new Promise((resolve, reject) =>
  {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(photo);
  });
}

export function useMyProfile(member)
{
  const memberId = member.email || member.name;
  const profileKey = `profile:${memberId}`;

  const [saved, setSaved] = useState(() => ({
    ...emptyProfile,
    ...readDraft(profileKey),
  }));
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  const editing = draft !== null;
  const profile = draft ?? saved;

  const profilePhoto = usePhotoPreview(profile.photo);
  let housingPhotoFile = null;
  if (profile.sharesPlace)
    housingPhotoFile = profile.housingPhoto;
  const housingPhoto = usePhotoPreview(housingPhotoFile);

  function update(name, value)
  {
    if (saving)
      return;
    setDraft((current) =>
    {
      if (current === null)
        return current;

      return { ...current, [name]: value };
    });
  }

  function updateField(event)
  {
    const field = event.currentTarget;
    let value;
    if (field.type === "checkbox")
      value = field.checked;
    else
      value = field.value;
    update(field.name, value);
  }

  function choosePhoto(event)
  {
    const input = event.currentTarget;
    const [file] = input.files;
    if (file)
      update(input.name, file);
    input.value = "";
  }

  function startEditing(editHousing = false)
  {
    let nextDraft = saved;
    if (editHousing)
      nextDraft = { ...saved, sharesPlace: true };
    setDraft(nextDraft);
    setStatusMessage("");
  }

  async function save(event)
  {
    event.preventDefault();
    if (!editing || saving)
      return;

    setSaving(true);
    try
    {
      const [photo, housingPhoto] = await Promise.all([
        photoForStorage(profile.photo),
        photoForStorage(profile.housingPhoto),
      ]);
      const nextProfile = { ...profile, photo, housingPhoto };
      saveDraft(profileKey, nextProfile);
      setSaved(nextProfile);
      setStatusMessage("Changes saved");
      setDraft(null);
    }
    catch (error)
    {
      if (error?.name === "QuotaExceededError")
        setStatusMessage("Changes could not be saved. Try using smaller photos.");
      else
        setStatusMessage("Changes could not be saved. Please try again.");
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
    housingPhoto,
    statusMessage,
    update,
    updateField,
    choosePhoto,
    startEditing,
    save,
    cancel,
  };
}
