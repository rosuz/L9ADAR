import { useLayoutEffect, useState } from "react";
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
import { ProfileSetupPage } from "./pages/ProfileSetupPage/ProfileSetupPage.jsx";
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
  const loginRedirect = <Navigate to={onboardingPaths.login} replace />;
  let profilePage = loginRedirect;
  let profileSetupPage = loginRedirect;
  if (session.active)
  {
    member = { name: session.name || "REGRAGUI A", email: session.email };
    profilePage = <MyProfile key={member.email || member.name} member={member} />;
    profileSetupPage = <ProfileSetupPage />;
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
    updateSession({ active: false });
    navigate("/", { replace: true });
  }

  return (
    <div className="min-h-dvh">
      <Header member={member} onLogOut={logOut} />
      <Routes>
        <Route 
          path="/" 
          element={<LandingPage member={member} />} />
        <Route 
          path={onboardingPaths.roommates} 
          element={null} />
        <Route 
          path={onboardingPaths.myProfile} 
          element={profilePage} />
        <Route
          path={onboardingPaths.login}
          element={<SignInPage onSignIn={signIn} />}
        />
        <Route
          path={onboardingPaths.signup}
          element={<SignUpPage onSignIn={signIn} />}
        />
        <Route path={onboardingPaths.profileSetup} element={profileSetupPage} />
        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />
      </Routes>
    </div>
  );
}
