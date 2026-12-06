import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from './Button.jsx';
import { FormField } from './FormField.jsx';
import { onboardingPaths, saveDraft, signupChoice, useOnboardingForm } from '../onboarding.js';

export function SignUpForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { field, errors, validate, clearError } = useOnboardingForm('signup');

  // Validation dyal password w 7fed smiya 9bel Roommates.
  function handleSubmit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const mismatch = data.get('password') !== data.get('confirmPassword');
    if (!validate(event.currentTarget, { confirmPassword: mismatch ? 'Passwords don’t match.' : '' })) return;

    const firstName = data.get('firstName').trim();
    const email = data.get('email').trim();
    saveDraft('signup', { firstName, email });
    saveDraft('choice', { housing: signupChoice(searchParams) });
    saveDraft('demoAccount', { name: firstName, email: email.toLowerCase() });
    saveDraft('session', { active: true, name: firstName, email: email.toLowerCase() });
    navigate(onboardingPaths.roommates);
  }

  return (
    <form
      className="w-full min-w-0 pt-[clamp(2rem,8vh,5rem)] [grid-area:form] max-[901px]:pt-0"
      aria-labelledby="signup-title"
      onSubmit={handleSubmit}
      noValidate
    >
      {/* Titre dyal Sign Up. */}
      <header className="mb-7">
        <h1 id="signup-title" className="text-[clamp(2.15rem,3.5vw,3.25rem)] leading-[1.05] font-bold tracking-[-.05em]">Create your account</h1>
      </header>

      {/* Champs dyal smiya, email w password. */}
      <div className="mb-4 grid gap-4">
        <FormField {...field('firstName')} label="First name" autoComplete="given-name" showLabel />
        <FormField {...field('email')} label="Email" type="email" autoComplete="email" showLabel />
        {/* Password w confirmation m3a les erreurs dyalhom. */}
        <div className="grid grid-cols-2 gap-4 max-[441px]:grid-cols-1">
          <div>
            <FormField
              label="Password"
              name="password"
              error={errors.password}
              type="password"
              autoComplete="new-password"
              minLength={8}
              aria-describedby="signup-password-hint"
              onChange={() => {
                clearError('password');
                clearError('confirmPassword');
              }}
              showLabel
            />
            <p className="mt-[.4rem] text-[.875rem] text-[#5c6861]" id="signup-password-hint">Use at least 8 characters.</p>
          </div>
          <FormField
            label="Confirm password"
            name="confirmPassword"
            error={errors.confirmPassword}
            type="password"
            autoComplete="new-password"
            minLength={8}
            onChange={() => clearError('confirmPassword')}
            showLabel
          />
        </div>
      </div>

      {/* Dkhol l Roommates w lien bach trje3 l Log in. */}
      <Button className="min-h-14 w-full cursor-pointer rounded-[.8rem] font-semibold transition-[transform,background-color] duration-200 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#397158] bg-[#2d604b] text-white hover:bg-[#244b3c]" type="submit">Continue to Roommates</Button>
      <p className="mt-[.8rem] text-center text-[#4f5b54]">Preview sign up. Your name will appear on My profile.</p>
      <p className="mt-5 text-center text-[#606b64]">Already have an account? <Link className="font-bold text-[#2d604b] underline underline-offset-[.18rem] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#397158]" to="/login">Log in</Link></p>
    </form>
  );
}
