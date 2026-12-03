import { Button } from './Button.jsx';
import { FormField } from './FormField.jsx';
import { onboardingPaths, saveDraft, signupChoice, useOnboardingForm } from '../onboarding.js';

export function SignUpForm({ navigate }) {
  const { field, errors, validate, clearError } = useOnboardingForm('signup');

  // Validation dyal password w 7fed l-brouillon 9bel About you.
  function handleSubmit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const mismatch = data.get('password') !== data.get('confirmPassword');
    if (!validate(event.currentTarget, { confirmPassword: mismatch ? 'Passwords don’t match.' : '' })) return;

    saveDraft('signup', { firstName: data.get('firstName').trim(), email: data.get('email') });
    saveDraft('choice', { housing: signupChoice() });
    navigate(onboardingPaths.profile);
  }

  return (
    <form
      className="auth-form"
      aria-labelledby="signup-title"
      onSubmit={handleSubmit}
      noValidate
    >
      {/* Titre dyal Sign Up. */}
      <header className="auth-form-heading">
        <h1 id="signup-title">Create your account</h1>
      </header>

      {/* Champs dyal smiya, email w password. */}
      <div className="signup-fields">
        <FormField {...field('firstName')} label="First name" autoComplete="given-name" showLabel />
        <FormField {...field('email')} label="Email" type="email" autoComplete="email" showLabel />
        {/* Password w confirmation m3a les erreurs dyalhom. */}
        <div className="signup-password-fields">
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
            <p className="signup-password-hint" id="signup-password-hint">Use at least 8 characters.</p>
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

      {/* Continue to profile w lien bach trje3 l Log in. */}
      <Button className="submit" type="submit">Continue to profile</Button>
      <p className="signup-status">Account creation is currently unavailable. You can preview profile setup.</p>
      <p className="auth-switch">Already have an account? <a href="/login">Log in</a></p>
    </form>
  );
}
