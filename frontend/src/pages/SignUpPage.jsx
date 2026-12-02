import { useEffect } from 'react';
import { HousingIntro } from '../components/HousingIntro.jsx';
import { SignUpForm } from '../components/SignUpForm.jsx';

export function SignUpPage() {
  useEffect(() => {
    document.title = 'Sign up — L9aDar';
  }, []);

  return (
    <div className="auth-layout" lang="en">
      <SignUpForm />
      <HousingIntro signup />
    </div>
  );
}
