import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { onboardingPaths } from "../../onboarding.js";

function getSignupErrors(form, firstName)
{
  const errors = {};
  const fields = ["firstName", "email", "password", "confirmPassword"];
  for (let i = 0; i < fields.length; i++)
  {
    const name = fields[i];
    const field = form.elements.namedItem(name);
    let value = firstName;
    if (name !== "firstName")
    {
      value = field.value.trim();
    }
    if (!value)
    {
      errors[name] = "Complete this field.";
    }
    else if (field.validity.typeMismatch)
    {
      errors[name] = "Enter a valid email address.";
    }
    else if (field.validity.tooShort)
    {
      errors[name] = "Use at least " + field.minLength + " characters.";
    }
  }

  const { password, confirmPassword } = form.elements;
  const nameLength = firstName.length;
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
  if (response.status === 409)
  {
    return { form: "This email or name is already in use. Try a different one." };
  }
  if (!response.ok)
  {
    throw Error("Signup request failed");
  }

  const { token } = await response.json();
  if (typeof token !== "string" || !token)
  {
    throw new Error("Invalid signup response");
  }

  return { token };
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
    const firstName = form.elements.firstName.value.trim();
    const nextErrors = getSignupErrors(form, firstName);
    const invalidFields = Object.keys(nextErrors);

    setErrors(nextErrors);
    if (invalidFields.length > 0)
    {
      return;
    }

    const email = form.elements.email.value.trim();
    const account = { name: firstName, email: email.toLowerCase() };
    submitting.current = true;
    try
    {
      const result = await createAccount(account, form.elements.password.value);
      if (result.form)
      {
        setErrors(result);
        return;
      }
      onSignIn(result.token);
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
