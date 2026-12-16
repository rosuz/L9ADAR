import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { onboardingPaths } from "../../onboarding.js";

export function useSignInForm(onSignIn)
{
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const submitting = useRef(false);

  async function handleSubmit(event)
  {
    event.preventDefault();
    if (submitting.current)
      return;

    const formData = new FormData(event.currentTarget);
    const email = formData.get("email").trim().toLowerCase();
    const password = formData.get("password");

    submitting.current = true;
    setError("");
    try
    {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
        }),
      });
      if (!response.ok)
      {
        if (response.status === 401)
          setError("Invalid email or password.");
        else
          setError("Could not log in. Please try again.");
        return;
      }

      let data = await response.json();
      if (data === null || data === undefined)
      {
        data = {};
      }
      const { user, token } = data;
      if (!user || typeof token !== "string" || !token)
      {
        setError("Could not log in. Please try again.");
        return;
      }

      onSignIn({
        id: user.id,
        name: user.name,
        email: user.email,
        token,
      });
      navigate(onboardingPaths.roommates);
    }
    catch
    {
      setError("Could not log in. Please try again.");
    }
    finally
    {
      submitting.current = false;
    }
  }

  return { error, handleSubmit };
}
