import { useEffect, useLayoutEffect } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { Header } from './components/Header.jsx';
import { onboardingPaths, readDraft, saveDraft } from './onboarding.js';
import { HousingDetailsPage, SearchPreferencesPage } from './pages/HousingPreferencesPage.jsx';
import { HousingStatusPage } from './pages/HousingStatusPage.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { LivingPreferencesPage } from './pages/LivingPreferencesPage.jsx';
import { ProfileSetupPage } from './pages/ProfileSetupPage.jsx';
import { RoommateProfilePage } from './pages/MemberProfilePage.jsx';
import { MyProfile } from './pages/MyProfile.jsx';
import { SignInPage } from './pages/SignInPage.jsx';
import { SignUpPage } from './pages/SignUpPage.jsx';

function AuthLayout() {
  return (
    <main className="mx-auto grid max-w-352 grid-cols-1 px-[clamp(1.5rem,5vw,5.5rem)] pb-[clamp(1.5rem,3vw,3rem)] max-[561px]:px-5 max-[561px]:pb-5">
      <Outlet />
    </main>
  );
}

function RoommatesPage() {
  useEffect(() => { document.title = 'Roommates — L9aDar'; }, []);
  return null;
}

export function App() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const navigate = useNavigate();
  const session = readDraft('session');
  const member = session.active ? {
    name: session.name || 'Amine El Idrissi',
    email: session.email,
  } : undefined;

  useLayoutEffect(() => {
    const anchor = location.hash && document.getElementById(location.hash.slice(1));
    if (anchor) anchor.scrollIntoView();
    else if (navigationType !== 'POP') window.scrollTo(0, 0);
  }, [location, navigationType]);

  function navigateOnboarding(path, { replace = false } = {}) {
    navigate(path, {
      replace,
      state: replace ? undefined : { onboardingFrom: location.pathname + location.search },
    });
  }

  function logOut() {
    saveDraft('session', { active: false });
    navigate('/', { replace: true });
  }

  return (
    <div className="min-h-dvh">
      <Header member={member} onLogOut={logOut} />
      <Routes>
        <Route path="/" element={<LandingPage member={member} />} />
        <Route path={onboardingPaths.roommates} element={<RoommatesPage />} />
        <Route path={onboardingPaths.myProfile} element={member
          ? (
            <main className="mx-auto w-[min(calc(100%_-_clamp(2rem,11vw,10rem)),82rem)] pt-[clamp(1.75rem,3.5vw,3.5rem)] pb-[clamp(2.5rem,4vw,4rem)] max-[601px]:w-[calc(100%_-_2rem)]">
              <MyProfile member={member} />
            </main>
          )
          : <Navigate to="/login" replace />}
        />
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<SignInPage key={location.search} />} />
          <Route path={onboardingPaths.signup} element={<SignUpPage key={location.search} />} />
          <Route path={onboardingPaths.profile} element={member
            ? <ProfileSetupPage key={location.search} navigate={navigateOnboarding} />
            : <Navigate to="/login" replace />}
          />
          <Route path={onboardingPaths.status} element={<HousingStatusPage navigate={navigateOnboarding} />} />
          <Route path={onboardingPaths.found} element={<HousingDetailsPage key={location.search} navigate={navigateOnboarding} />} />
          <Route path={onboardingPaths.searching} element={<SearchPreferencesPage key={location.search} navigate={navigateOnboarding} />} />
          <Route path={onboardingPaths.living} element={<LivingPreferencesPage key={location.search} navigate={navigateOnboarding} />} />
          <Route path="/roommates/:roommateId" element={<RoommateProfilePage />} />
          <Route path="*" element={<SignInPage key={location.pathname} />} />
        </Route>
      </Routes>
    </div>
  );
}
