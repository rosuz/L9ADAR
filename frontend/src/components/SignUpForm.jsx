import { useState } from 'react';
import { Button } from './Button.jsx';
import { FormField } from './FormField.jsx';

export function SignUpForm() {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showConfirmationError, setShowConfirmationError] = useState(false);
  const [registrationUnavailable, setRegistrationUnavailable] = useState(false);

  const confirmationError = showConfirmationError && confirmation && password !== confirmation
    ? 'Passwords don’t match.'
    : undefined;

  function handleSubmit(event) {
    event.preventDefault();
    setShowConfirmationError(true);

    if (password !== confirmation) {
      const confirmationField = event.currentTarget.elements.namedItem('confirmPassword');
      if (confirmationField instanceof HTMLInputElement) confirmationField.focus();
      return;
    }

    setRegistrationUnavailable(true);
  }

  return (
    <form
      className="auth-form"
      aria-labelledby="signup-title"
      onSubmit={handleSubmit}
      onInvalid={() => setShowConfirmationError(true)}
      onChange={() => setRegistrationUnavailable(false)}
    >
      <header className="auth-form-heading">
        <h1 id="signup-title">Create your account</h1>
      </header>

      <div className="signup-fields">
        <FormField label="First name" name="firstName" type="text" autoComplete="given-name" pattern=".*\S.*" showLabel />
        <FormField label="Email" name="email" type="email" autoComplete="email" showLabel />
        <div className="signup-password-fields">
          <div>
            <FormField
              label="Password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              aria-describedby="signup-password-hint"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              showLabel
            />
            <p className="signup-password-hint" id="signup-password-hint">Use at least 8 characters.</p>
          </div>
          <FormField
            label="Confirm password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            minLength={8}
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            onBlur={() => setShowConfirmationError(true)}
            error={confirmationError}
            showLabel
          />
        </div>
      </div>

      <Button className="submit" type="submit">Create account</Button>
      <p className="signup-status" role="status">
        {registrationUnavailable && 'Account creation is currently unavailable.'}
      </p>
      <p className="auth-switch">Already have an account? <a href="/login">Log in</a></p>
    </form>
  );
}
