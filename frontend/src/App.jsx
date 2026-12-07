import { startTransition, useLayoutEffect, useState } from "react";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useNavigationType,
} from "react-router-dom";
import { Header } from "./components/Header.jsx";
import { onboardingPaths } from "./onboarding.js";
import { LandingPage } from "./pages/LandingPage/LandingPage.jsx";
import { MyProfile } from "./pages/MyProfile/MyProfile.jsx";
import { SignInPage } from "./pages/SignInPage/SignInPage.jsx";
import { SignUpPage } from "./pages/SignUpPage/SignUpPage.jsx";
import { readDraft, saveDraft } from "./sessionStorage.js";

export function App()
{
  const location = useLocation();
  const navigationType = useNavigationType();
  const navigate = useNavigate();
  const [session, setSession] = useState(() => readDraft("session"));
  let member = null;
  let profilePage = <Navigate to={onboardingPaths.login} replace />;
  if (session.active)
  {
    member = { name: session.name || "REGRAGUI A", email: session.email };
    profilePage = <MyProfile key={member.email || member.name} member={member} />;
  }

  useLayoutEffect(() =>
  {
    const anchor = document.getElementById(location.hash.slice(1));
    if (anchor)
      anchor.scrollIntoView();
    else if (navigationType !== "POP")
      window.scrollTo(0, 0);
  }, [location, navigationType]);

  function updateSession(nextSession)
  {
    saveDraft("session", nextSession);
    setSession(nextSession);
  }

  function signIn(account)
  {
    updateSession({ ...account, active: true });
  }

  function logOut()
  {
    // Move to Home in the same update so the profile guard cannot redirect first.
    startTransition(() =>
    {
      updateSession({ active: false });
      navigate("/", { replace: true });
    });
  }

  return (
    <div className="min-h-dvh">
      <Header member={member} onLogOut={logOut} />
      <Routes>
        <Route path="/" element={<LandingPage member={member} />} />
        <Route path={onboardingPaths.roommates} element={null} />
        <Route path={onboardingPaths.myProfile} element={profilePage} />
        <Route
          path={onboardingPaths.login}
          element={<SignInPage key={location.search} onSignIn={signIn} />}
        />
        <Route
          path={onboardingPaths.signup}
          element={<SignUpPage key={location.search} onSignIn={signIn} />}
        />
        <Route
          path="*"
          element={<SignInPage key={location.pathname} onSignIn={signIn} />}
        />
      </Routes>
    </div>
  );
}
