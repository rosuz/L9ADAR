import { useEffect } from 'react';
import { HousingIntro } from '../components/HousingIntro.jsx';
import { SignUpForm } from '../components/SignUpForm.jsx';

export function SignUpPage({ navigate }) {
  useEffect(() => {
    document.title = 'Sign up — L9aDar';
  }, []);

  return (
    <div className="auth-layout" lang="en">
      {/* Formulaire bach ybda l-user onboarding. */}
      <SignUpForm navigate={navigate} />
      {/* Tswira dyal Sign Up 7da l-formulaire. */}
      <HousingIntro signup />
    </div>
  );
}
