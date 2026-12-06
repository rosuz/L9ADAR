import { useLayoutEffect } from "react";
import {
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useNavigationType,
} from "react-router-dom";
import { Header } from "./components/Header.jsx";
import { onboardingPaths, readDraft, saveDraft } from "./onboarding.js";
import { LandingPage } from "./pages/LandingPage/LandingPage.jsx";
import { MyProfile } from "./pages/MyProfile/MyProfile.jsx";
import { SignInPage } from "./pages/SignInPage/SignInPage.jsx";
import { SignUpPage } from "./pages/SignUpPage/SignUpPage.jsx";

function AuthLayout() {
  return (
    <main className="mx-auto grid max-w-352 grid-cols-1 px-[clamp(1.5rem,5vw,5.5rem)] pb-[clamp(1.5rem,3vw,3rem)] max-[561px]:px-5 max-[561px]:pb-5">
      <Outlet />
    </main>
  );
}

export function App() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const navigate = useNavigate();
  const session = readDraft("session");
  const member = session.active
    ? {
        name: session.name || "Amine El Idrissi",
        email: session.email,
      }
    : undefined;

  useLayoutEffect(() => {
    const anchor =
      location.hash && document.getElementById(location.hash.slice(1));
    if (anchor) anchor.scrollIntoView();
    else if (navigationType !== "POP") window.scrollTo(0, 0);
  }, [location, navigationType]);

  function logOut() {
    saveDraft("session", { active: false });
    navigate("/", { replace: true });
  }

  return (
    <div className="min-h-dvh">
      <Header member={member} onLogOut={logOut} />
      <Routes>
        <Route path="/" element={<LandingPage member={member} />} />
        <Route path={onboardingPaths.roommates} element={null} />
        <Route
          path={onboardingPaths.myProfile}
          element={
            member ? (
              <MyProfile member={member} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<SignInPage key={location.search} />} />
          <Route
            path={onboardingPaths.signup}
            element={<SignUpPage key={location.search} />}
          />
          <Route path="*" element={<SignInPage key={location.pathname} />} />
        </Route>
      </Routes>
    </div>
  );
}
