import { useEffect, useState } from "react";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { Header } from "./components/Header.jsx";
import { onboardingPaths } from "./onboarding.js";
import { LandingPage } from "./pages/LandingPage/LandingPage.jsx";
import { MyProfile } from "./pages/MyProfile/MyProfile.jsx";
import { ProfileSetupPage } from "./pages/ProfileSetupPage/ProfileSetupPage.jsx";
import { SignInPage } from "./pages/SignInPage/SignInPage.jsx";
import { SignUpPage } from "./pages/SignUpPage/SignUpPage.jsx";
import { AdminPage } from "./pages/AdminPage.jsx";
import { MessagesPage } from "./pages/MessagesPage.jsx";
import { RoommateProfilePage } from "./pages/RoommateProfilePage.jsx";
import { RoommatesPage } from "./pages/RoommatesPage.jsx";
import { readDraft, saveDraft } from "./sessionStorage.js";

export function App()
{
  const location = useLocation();
  const navigate = useNavigate();
  const [session, setSession] = useState(() => readDraft("session"));
  let member = null;
  let profilePage = <Navigate to={onboardingPaths.login} replace />;
  if (session.active)
  {
    member = { name: session.name || "REGRAGUI A", email: session.email };
    profilePage = <MyProfile key={member.email || member.name} member={member} />;
  }
  const messagesPage = session.active
    ? <MessagesPage />
    : <Navigate to={onboardingPaths.login} replace />;

  useEffect(() =>
  {
    const targetElement = document.getElementById(location.hash.slice(1));
    if (targetElement)
      targetElement.scrollIntoView();
    else
      window.scrollTo(0, 0);
  }, [location]);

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
          element={<RoommatesPage />}
        />
        <Route
          path={`${onboardingPaths.roommates}/:id`}
          element={<RoommateProfilePage />}
        />
        <Route
          path={onboardingPaths.messages}
          element={messagesPage}
        />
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
        <Route
          path={onboardingPaths.profileSetup}
          element={<ProfileSetupPage />}
        />
        {import.meta.env.DEV &&
          import.meta.env.VITE_ENABLE_ADMIN_PROTOTYPE === "true" && (
            <Route path="/admin" element={<AdminPage />} />
          )}
        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />
      </Routes>
    </div>
  );
}
