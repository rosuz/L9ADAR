import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  useProfileEdit,
  onboardingPaths,
  readDraft,
  saveDraft,
} from "../../onboarding.js";

const demoProfile = {
  photo: null,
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

function usePhotoUrl(file) {
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  if (preview && preview.file === file) {
    return preview.url;
  }
  return "";
}

export function useMyProfile({ member }) {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const editingFromLink = useProfileEdit();
  const editingHousingFromLink = editingFromLink && hash === "#housing-title";
  const genderDraftKey = `profile-gender:${member.email || member.name}`;
  const [saved, setSaved] = useState(() => ({
    ...demoProfile,
    ...readDraft("living"),
    ...readDraft(genderDraftKey),
  }));
  const [draft, setDraft] = useState(() => {
    if (editingHousingFromLink) {
      return { ...saved, sharesPlace: true };
    }
    return saved;
  });
  const [editingLocally, setEditingLocally] = useState(false);
  const editing = editingFromLink || editingLocally;
  const [showSaved, setShowSaved] = useState(false);
  const heading = useRef(null);
  const housingSection = useRef(null);
  let profile;
  if (editing) {
    profile = draft;
  } else {
    profile = saved;
  }

  let housingPhotoFile = null;
  if (profile.sharesPlace) {
    housingPhotoFile = profile.housingPhoto;
  }

  const profilePhoto = usePhotoUrl(profile.photo);
  const housingPhoto = usePhotoUrl(housingPhotoFile);

  useEffect(() => {
    document.title = "My profile — L9aDar";
  }, []);
  useEffect(() => {
    if (editing && editingHousingFromLink) {
      housingSection.current?.querySelector("#city")?.focus();
    } else {
      heading.current?.focus({ preventScroll: true });
    }
  }, [editing, editingHousingFromLink]);

  function update(name, value) {
    setDraft((current) => ({ ...current, [name]: value }));
    setShowSaved(false);
  }

  function choosePhoto(event) {
    const input = event.currentTarget;
    if (input.files[0]) update(input.name, input.files[0]);
    input.value = "";
  }

  function stopEditing() {
    setEditingLocally(false);
    if (editingFromLink) navigate(onboardingPaths.myProfile, { replace: true });
  }

  function save(event) {
    event.preventDefault();
    if (!editing) return;
    setSaved(draft);
    saveDraft(genderDraftKey, { gender: draft.gender ?? "" });
    setShowSaved(true);
    stopEditing();
  }

  function cancel() {
    setDraft(saved);
    setShowSaved(false);
    stopEditing();
  }

  function edit() {
    setDraft(saved);
    setShowSaved(false);
    setEditingLocally(true);
  }

  function editHousing() {
    setDraft({ ...saved, sharesPlace: true });
    setShowSaved(false);
    setEditingLocally(true);
    requestAnimationFrame(() =>
      housingSection.current?.querySelector("#city")?.focus(),
    );
  }

  return {
    editing,
    profile,
    profilePhoto,
    housingPhoto,
    showSaved,
    heading,
    housingSection,
    update,
    choosePhoto,
    save,
    cancel,
    edit,
    editHousing,
  };
}
