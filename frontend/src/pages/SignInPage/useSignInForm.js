import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { onboardingPaths, readDraft, saveDraft } from "../../onboarding.js";

export function useSignInForm() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);

  function togglePassword() {
    setShowPassword((visible) => !visible);
  }

  function handleSubmit(event) {
    event.preventDefault();
    const email = new FormData(event.currentTarget)
      .get("email")
      .trim()
      .toLowerCase();
    const account = readDraft("demoAccount");
    let name;
    if (email === account.email) {
      name = account.name;
    }

    saveDraft("session", {
      active: true,
      email,
      name,
    });
    navigate(onboardingPaths.roommates);
  }

  return { showPassword, togglePassword, handleSubmit };
}
