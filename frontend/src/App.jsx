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
import Footer from "./components/Foter.jsx";
import Admin from "./pages/Admin.jsx";
import Messages from "./pages/Message.jsx";
import RoommateProfile from "./pages/RommateProfils.jsx";
import Roommates from "./pages/Rommates.jsx";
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
    localStorage.setItem("token", account.token);
    updateSession({
      ...account,
      active: true,
    });
  }

  function logOut()
  {
    updateSession({ active: false });
    navigate("/", { replace: true });
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <Header member={member} onLogOut={logOut} />
      <main className="flex flex-1 flex-col">
        <Routes>
        <Route 
          path="/" 
          element={<LandingPage />} />
        <Route 
          path={onboardingPaths.roommates} 
          element={<Roommates />} />
        <Route path="/rommates" element={<Roommates />} />
        <Route path="/rommates/:id" element={<RoommateProfile />} />
        <Route path="/roommates/:id" element={<RoommateProfile />} />
        <Route path="/message" element={<Messages />} />
        <Route path="/admin" element={<Admin />} />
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
        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}
