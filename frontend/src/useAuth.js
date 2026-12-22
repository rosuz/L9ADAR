import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { cities, preferenceSections } from "./profilePreferences.js";
import { onboardingPaths } from "./onboarding.js";

export function useAuth()
{
  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const [session, setSession] = useState(() =>
  {
    if (!token)
    {
      return null;
    }
  });
  const isAdmin = Boolean(session && session.role === "ADMIN");
  let profileComplete = isAdmin;
  if (session && !isAdmin)
  {
    let amount = session.budget;
    if (session.hasPlace)
    {
      amount = session.rent;
    }

    profileComplete = typeof session.hasPlace === "boolean"
      && Number.isInteger(session.age)
      && session.age >= 16 && session.age <= 120
      && cities.includes(session.city)
      && amount !== null && amount !== undefined;

    for (let i = 0; profileComplete && i < preferenceSections.length; i++)
    {
      const questions = preferenceSections[i].preferences;
      for (let j = 0; j < questions.length; j++)
      {
        const question = questions[j];
        if (!session.preferences || !question.options.includes(session.preferences[question.name]))
        {
          profileComplete = false;
          break;
        }
      }
    }
  }
  const setupRequired = Boolean(session && !profileComplete);

  useEffect(function loadSession()
  {
    const controller = new AbortController();

    async function restoreSession()
    {
      if (!token)
      {
        setSession(null);
        return;
      }

      try
      {
        const response = await fetch("/api/users/me", {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        let user = null;
        if (response.ok)
        {
          user = await response.json();
        }
        if (controller.signal.aborted || localStorage.getItem("token") !== token)
        {
          return;
        }

        if (response.status === 401)
        {
          localStorage.removeItem("token");
          setSession(null);
        }
        else if (user)
        {
          setSession(user);
        }
        else
        {
          setSession(null);
        }
      }
      catch
      {
        // A network failure does not invalidate the stored JWT
        if (!controller.signal.aborted && localStorage.getItem("token") === token)
        {
          setSession(null);
        }
      }
    }

    restoreSession();
    return () => controller.abort();
  }, [token]);

  function signIn(token)
  {
    localStorage.setItem("token", token);
    setSession(undefined);
  }

  async function logOut()
  {
    const token = localStorage.getItem("token");
    localStorage.removeItem("token");
    setSession(null);
    if (isAdmin)
    {
      navigate(onboardingPaths.login, { replace: true });
    }
    else
    {
      navigate("/", { replace: true });
    }

    if (!token)
    {
      return;
    }

    try
    {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        keepalive: true,
      });
      if (!response.ok && response.status !== 401)
      {
        console.warn("Server logout could not be confirmed.");
      }
    }
    catch
    {
      console.warn("Server logout could not be confirmed.");
    }
  }

  return { session, setSession, token, isAdmin, setupRequired, signIn, logOut };
}
