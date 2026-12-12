import { useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { onboardingPaths } from "../../onboarding.js";
import { readDraft, saveDraft } from "../../sessionStorage.js";

function getFieldError(field)
{
  if (field.validity.valueMissing || !field.value.trim())
    return "Complete this field.";
  if (field.validity.typeMismatch)
    return "Enter a valid email address.";
  if (field.validity.tooShort)
    return `Use at least ${field.minLength} characters.`;
}

export function useSignUpForm(onSignIn)
{
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitting = useRef(false);
  const draft = readDraft("signup");
  const sharingHousing = searchParams.get("housing") === "found";

  function clearError(name)
  {
    setErrors((currentErrors) =>
    {
      if (!currentErrors[name])
        return currentErrors;
      return { ...currentErrors, [name]: undefined };
    });
  }

  function updateDraft(event)
  {
    const { name, form } = event.currentTarget;
    const { firstName, email } = form.elements;
    saveDraft("signup", { firstName: firstName.value, email: email.value });
    clearError(name);
  }

  async function handleSubmit(event)
  {
    event.preventDefault();
    if (submitting.current)
      return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const firstName = data.get("firstName").trim();
    const nextErrors = {};

    for (const name of ["firstName", "email", "password", "confirmPassword"])
    {
      const error = getFieldError(form.elements.namedItem(name));
      if (error)
        nextErrors[name] = error;
    }

    if (!nextErrors.firstName && (firstName.length < 2 || firstName.length > 50))
      nextErrors.firstName = "Use 2 to 50 characters for your first name.";

    const password = data.get("password");
    if (!nextErrors.password && password.length > 128)
      nextErrors.password = "Use at most 128 characters.";

    const passwordsMatch = password === data.get("confirmPassword");
    if (!nextErrors.confirmPassword && !passwordsMatch)
      nextErrors.confirmPassword = "Passwords don’t match.";

    setErrors(nextErrors);
    const [firstInvalidField] = Object.keys(nextErrors);
    if (firstInvalidField)
    {
      form.elements.namedItem(firstInvalidField).focus();
      return;
    }

    const email = data.get("email").trim();
    const account = { name: firstName, email: email.toLowerCase() };
    submitting.current = true;
    setIsSubmitting(true);
    let signupSucceeded = false;
    try
    {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...account, password }),
      });
      if (!response.ok)
        throw new Error("Signup request failed");

      const { user, token } = await response.json();
      if (!user || typeof token !== "string" || !token)
        throw new Error("Invalid signup response");

      saveDraft("signup", { firstName, email });
      saveDraft("demoAccount", account);
      onSignIn({ id: user.id, name: user.name, email: user.email, token });
      signupSucceeded = true;
    }
    catch
    {
      setErrors({ form: "Unable to create your account. Please try again." });
    }

    submitting.current = false;
    setIsSubmitting(false);
    if (!signupSucceeded)
      return;

    if (sharingHousing)
      navigate(`${onboardingPaths.profileSetup}?housing=found`);
    else
      navigate(onboardingPaths.profileSetup);
  }

  return { draft, errors, isSubmitting, updateDraft, clearError, handleSubmit };
}
