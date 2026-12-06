import { useEffect } from 'react';
import { HousingIntro } from '../components/HousingIntro.jsx';
import { SignInForm } from '../components/SignInForm.jsx';

export function SignInPage() {
  useEffect(() => {
    document.title = 'Log in — L9aDar';
  }, []);

  return (
    <div className="auth-layout">
      {/* Formulaire dyal connexion. */}
      <SignInForm />
      {/* Tswira w presentation 7da l-formulaire. */}
      <HousingIntro />
    </div>
  );
}
