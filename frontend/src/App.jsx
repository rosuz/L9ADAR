import { useEffect, useState } from 'react';
import './styles/App.css';
import { Header } from './components/Header.jsx';
import { onboardingPaths, readDraft } from './onboarding.js';
import { HousingDetailsPage, SearchPreferencesPage } from './pages/HousingPreferencesPage.jsx';
import { HousingStatusPage } from './pages/HousingStatusPage.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { LivingPreferencesPage } from './pages/LivingPreferencesPage.jsx';
import { ProfileSetupPage } from './pages/ProfileSetupPage.jsx';
import { RoommatesPage } from './pages/RoommatesPage.jsx';
import { MyProfilePage, RoommateProfilePage } from './pages/MemberProfilePage.jsx';
import { SignInPage } from './pages/SignInPage.jsx';
import { SignUpPage } from './pages/SignUpPage.jsx';

const authPages = {
  [onboardingPaths.signup]: SignUpPage,
  [onboardingPaths.profile]: ProfileSetupPage,
  [onboardingPaths.status]: HousingStatusPage,
  [onboardingPaths.found]: HousingDetailsPage,
  [onboardingPaths.searching]: SearchPreferencesPage,
  [onboardingPaths.living]: LivingPreferencesPage,
  [onboardingPaths.roommates]: RoommatesPage,
  [onboardingPaths.myProfile]: MyProfilePage,
};

export function App() {
  const [location, setLocation] = useState(() => window.location.href);
  const pathname = new URL(location).pathname.replace(/\/$/, '');

  useEffect(() => {
    const updateLocation = () => setLocation(window.location.href);
    window.addEventListener('popstate', updateLocation);
    return () => window.removeEventListener('popstate', updateLocation);
  }, []);

  function navigate(path, { replace = false } = {}) {
    const { pathname, search } = window.location;
    if (replace) window.history.replaceState(null, '', path);
    else window.history.pushState({ onboardingFrom: pathname + search }, '', path);
    window.scrollTo(0, 0);
    setLocation(window.location.href);
  }

  if (pathname === '') return <LandingPage />;

  const roommateId = pathname.match(/^\/roommates\/([^/]+)$/)?.[1];
  const Page = roommateId ? RoommateProfilePage : (authPages[pathname] ?? SignInPage);
  const showMyProfile = Boolean(roommateId || pathname === onboardingPaths.roommates || pathname === onboardingPaths.myProfile);

  return (
    <main className="auth-page">
      <Header member={showMyProfile ? { name: readDraft('signup').firstName, photo: readDraft('photo').url } : undefined} />
      <Page key={location} navigate={navigate} />
    </main>
  );
}
