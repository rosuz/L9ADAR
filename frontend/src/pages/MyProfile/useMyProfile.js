import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { onboardingPaths } from "../../onboarding.js";
import { readDraft, saveDraft } from "../../sessionStorage.js";

const demoProfile = {
  photo: null,
  gender: "",
  bio: "I enjoy cooking and usually keep evenings quiet.",
  dailyActivity: "I work in design.",
  languages: ["Darija", "French"],
  sharesPlace: false,
  city: "Rabat",
  neighborhood: "Agdal",
  rent: "2000",
  description: "Looking for one roommate from January.",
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
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const editingFromLink = searchParams.get("edit") === "profile";
  const housingLink = editingFromLink && location.hash === "#housing-title";
  let linkKey = null;
  if (editingFromLink)
    linkKey = location.key;
  const memberId = member.email || member.name;
  const profileKey = `profile:${memberId}`;

  const [saved, setSaved] = useState(() => ({
    ...demoProfile,
    ...readDraft("living"),
    ...readDraft(`profile-gender:${memberId}`),
    ...readDraft(profileKey),
  }));
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  // An edit opened by a link belongs to that history entry.
  let currentDraft = null;
  if (draft?.linkKey === linkKey)
    currentDraft = draft;
  const editing = editingFromLink || currentDraft !== null;
  const focusHousing = currentDraft?.focusHousing ?? housingLink;

  let profile = saved;
  if (currentDraft)
    profile = currentDraft.profile;
  else if (housingLink)
    profile = { ...saved, sharesPlace: true };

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
      let currentProfile = profile;
      if (current?.linkKey === linkKey)
        currentProfile = current.profile;
      return {
        profile: { ...currentProfile, [name]: value },
        focusHousing,
        linkKey,
      };
    });
    setStatusMessage("");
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

  function startEditing(focusHousing = false)
  {
    let profile = saved;
    if (focusHousing)
      profile = { ...saved, sharesPlace: true };
    setDraft({
      profile,
      focusHousing,
      linkKey: null,
    });
    setStatusMessage("");
  }

  function stopEditing(editUrl = window.location.href)
  {
    setDraft(null);
    if (editingFromLink && window.location.href === editUrl)
      navigate(onboardingPaths.myProfile, { replace: true });
  }

  async function save(event)
  {
    event.preventDefault();
    if (!editing || saving)
      return;

    const editUrl = window.location.href;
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
      stopEditing(editUrl);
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
    stopEditing();
  }

  return {
    editing,
    saving,
    focusHousing,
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
