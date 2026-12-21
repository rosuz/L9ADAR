import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { onboardingPaths } from "./onboarding.js";

export function useAuth()
{
  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const [session, setSession] = useState(() =>
  {
    if (!token)
      return null;
  });
  const isAdmin = Boolean(session && session.role === "ADMIN");
  let profileComplete = isAdmin;
  if (session && !isAdmin)
  {
    const city = session.city;
    if (city !== null && city.trim())
    {
      const profession = session.profession;
      if (profession !== null && profession.trim())
      {
        profileComplete = session.hasPlace
          || (session.budget !== null && session.moveInDate !== null);
      }
    }
  }
  const setupRequired = Boolean(session && !profileComplete);

  useEffect(() =>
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
          return;

        if (response.status === 401)
        {
          localStorage.removeItem("token");
          setSession(null);
        }
        else if (user)
          setSession(user);
        else
          setSession(null);
      }
      catch
      {
        // A network failure does not invalidate the stored JWT
        if (!controller.signal.aborted && localStorage.getItem("token") === token)
          setSession(null);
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
      navigate(onboardingPaths.login, { replace: true });
    else
      navigate("/", { replace: true });

    if (!token)
      return;

    try
    {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        keepalive: true,
      });
      if (!response.ok && response.status !== 401)
        console.warn("Server logout could not be confirmed.");
    }
    catch
    {
      console.warn("Server logout could not be confirmed.");
    }
  }

  return { session, setSession, token, isAdmin, setupRequired, signIn, logOut };
}
