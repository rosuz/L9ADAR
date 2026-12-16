import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { AppRoutes } from "./AppRoutes.jsx";
import { Header } from "./components/Header.jsx";
import Footer from "./components/Foter.jsx";
import { useAuth } from "./useAuth.js";

export function App()
{
  const location = useLocation();
  const { session, setSession, token, setupRequired, signIn, logOut } = useAuth();
  let member = null;
  if (session)
    member = { name: session.name, email: session.email, avatar: session.avatar };

  useEffect(() =>
  {
    const targetElement = document.getElementById(location.hash.slice(1));
    if (targetElement)
      targetElement.scrollIntoView();
    else
      window.scrollTo(0, 0);
  }, [location]);

  return (
    <div className="flex min-h-dvh flex-col">
      <Header member={member} onLogOut={logOut} setupRequired={setupRequired} />
      <main className="flex flex-1 flex-col">
        <AppRoutes
          session={session}
          member={member}
          token={token}
          setupRequired={setupRequired}
          signIn={signIn}
          onProfileSaved={setSession}
        />
      </main>
      <Footer />
    </div>
  );
}
