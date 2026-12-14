import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { onboardingPaths } from "../../onboarding.js";
import { readDraft, saveDraft } from "../../sessionStorage.js";

function getSignupErrors(form)
{
  const errors = {};
  for (const name of ["firstName", "email", "password", "confirmPassword"])
  {
    const field = form.elements.namedItem(name);
    if (!field.value.trim())
      errors[name] = "Complete this field.";
    else if (field.validity.typeMismatch)
      errors[name] = "Enter a valid email address.";
    else if (field.validity.tooShort)
      errors[name] = `Use at least ${field.minLength} characters.`;
  }

  const { firstName, password, confirmPassword } = form.elements;
  const nameLength = firstName.value.trim().length;
  if (!errors.firstName && (nameLength < 2 || nameLength > 50))
    errors.firstName = "Use 2 to 50 characters for your first name.";

  if (!errors.password && password.value.length > 128)
    errors.password = "Use at most 128 characters.";

  if (!errors.confirmPassword && password.value !== confirmPassword.value)
    errors.confirmPassword = "Passwords don’t match.";

  return errors;
}

async function createAccount(account, password)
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
  
  return { user, token };
}

export function useSignUpForm(onSignIn)
{
  const navigate = useNavigate();
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitting = useRef(false);
  const draft = readDraft("signup");

  function handleFieldChange(event)
  {
    const { name, form } = event.currentTarget;
    if (name === "firstName" || name === "email")
    {
      const { firstName, email } = form.elements;
      saveDraft("signup", { firstName: firstName.value, email: email.value });
    }

    setErrors((currentErrors) =>
    {
      if (name === "password" && currentErrors.confirmPassword)
        return { ...currentErrors, password: undefined, confirmPassword: undefined };
      if (currentErrors[name])
        return { ...currentErrors, [name]: undefined };
      return currentErrors;
    });
  }

  async function handleSubmit(event)
  {
    event.preventDefault();
    if (submitting.current)
      return;

    const form = event.currentTarget;
    const nextErrors = getSignupErrors(form);

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0)
      return;

    const firstName = form.elements.firstName.value.trim();
    const email = form.elements.email.value.trim();
    const account = { name: firstName, email: email.toLowerCase() };
    submitting.current = true;
    setIsSubmitting(true);
    try
    {
      const { user, token } = await createAccount(account, form.elements.password.value);
      saveDraft("signup", { firstName, email });
      saveDraft("demoAccount", account);
      onSignIn({ id: user.id, name: user.name, email: user.email, token });
    }
    catch
    {
      setErrors({ form: "Unable to create your account. Please try again." });
      return;
    }
    finally
    {
      submitting.current = false;
      setIsSubmitting(false);
    }

    navigate(onboardingPaths.profileSetup);
  }

  return { draft, errors, isSubmitting, handleFieldChange, handleSubmit };
}
