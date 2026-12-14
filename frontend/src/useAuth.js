import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { clearDraft } from "./sessionStorage.js";

export function useAuth()
{
  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const [session, setSession] = useState(() =>
  {
    if (!token)
      return null;
  });
  const profileComplete = Boolean(
    session?.city?.trim() && session.profession?.trim() &&
    (session.hasPlace || (Number.isInteger(session.budget) && session.moveInDate))
  );
  const setupRequired = Boolean(session && !profileComplete);

  useEffect(() =>
  {
    clearDraft("session");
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
          cache: "no-store",
          signal: controller.signal,
        });
        const user = response.ok ? await response.json() : null;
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
        // A network failure does not invalidate the stored JWT.
        if (!controller.signal.aborted && localStorage.getItem("token") === token)
          setSession(null);
      }
    }

    restoreSession();
    return () => controller.abort();
  }, [token]);

  function signIn(account)
  {
    localStorage.setItem("token", account.token);
    setSession(undefined);
  }

  async function logOut()
  {
    const token = localStorage.getItem("token");
    localStorage.removeItem("token");
    setSession(null);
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

  return { session, setSession, token, setupRequired, signIn, logOut };
}
