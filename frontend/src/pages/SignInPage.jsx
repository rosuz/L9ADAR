import { useEffect } from 'react';
import { HousingIntro } from '../components/HousingIntro.jsx';
import { SignInForm } from '../components/SignInForm.jsx';

export function SignInPage() {
  useEffect(() => {
    document.title = 'Log in — L9aDar';
  }, []);

  return (
    <div className="auth-layout">
      <SignInForm />
      <HousingIntro />
    </div>
  );
}
