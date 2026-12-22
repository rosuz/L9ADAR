import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { onboardingPaths } from "../../onboarding.js";

function getSignupErrors(form)
{
  const errors = {};
  const fields = ["firstName", "email", "password", "confirmPassword"];
  for (let i = 0; i < fields.length; i++)
  {
    const name = fields[i];
    const field = form.elements.namedItem(name);
    if (!field.value.trim())
    {
      errors[name] = "Complete this field.";
    }
    else if (field.validity.typeMismatch)
    {
      errors[name] = "Enter a valid email address.";
    }
    else if (field.validity.tooShort)
    {
      errors[name] = `Use at least ${field.minLength} characters.`;
    }
  }

  const { firstName, password, confirmPassword } = form.elements;
  const nameLength = firstName.value.trim().length;
  if (!errors.firstName && (nameLength < 2 || nameLength > 50))
  {
    errors.firstName = "Use 2 to 50 characters for your first name.";
  }

  if (!errors.password && password.value.length > 128)
  {
    errors.password = "Use at most 128 characters.";
  }

  if (!errors.confirmPassword && password.value !== confirmPassword.value)
  {
    errors.confirmPassword = "Passwords don’t match.";
  }

  return errors;
}

async function createAccount(account, password)
{
  const response = await fetch("/api/auth/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: account.name,
      email: account.email,
      password,
    }),
  });
  if (!response.ok)
  {
    throw Error("Signup request failed");
  }

  const { token } = await response.json();
  if (typeof token !== "string" || !token)
  {
    throw new Error("Invalid signup response");
  }

  return token;
}

export function useSignUpForm(onSignIn)
{
  const navigate = useNavigate();
  const [errors, setErrors] = useState({});
  const submitting = useRef(false);

  async function handleSubmit(event)
  {
    event.preventDefault();
    if (submitting.current)
    {
      return;
    }

    const form = event.currentTarget;
    const nextErrors = getSignupErrors(form);

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0)
    {
      return;
    }

    const firstName = form.elements.firstName.value.trim();
    const email = form.elements.email.value.trim();
    const account = { name: firstName, email: email.toLowerCase() };
    submitting.current = true;
    try
    {
      const token = await createAccount(account, form.elements.password.value);
      onSignIn(token);
    }
    catch
    {
      setErrors({ form: "Unable to create your account. Please try again." });
      return;
    }
    finally
    {
      submitting.current = false;
    }

    navigate(onboardingPaths.profileSetup);
  }

  return { errors, handleSubmit };
}
