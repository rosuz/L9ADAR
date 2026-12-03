import { Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import { useState } from 'react';
import { Button } from './Button.jsx';
import { FormField } from './FormField.jsx';

export function SignInForm() {
  const [showPassword, setShowPassword] = useState(false);
  const PasswordIcon = showPassword ? EyeOff : Eye;

  return (
    <form className="auth-form" method="post" action="/api/auth/login" aria-labelledby="signin-title">
      {/* Titre w chre7 dyal connexion. */}
      <header className="auth-form-heading">
        <h1 id="signin-title">Welcome to L9aDar</h1>
        <p>Log in to continue</p>
      </header>

      {/* Option Google li katban fo9 l-formulaire. */}
      <Button className="google"><span>G</span> Continue with Google</Button>
      <p className="divider"><span>or</span></p>

      {/* Champs email w password, m3a bouton bach yban password. */}
      <FormField icon={Mail} label="Email" name="email" type="email" autoComplete="email" />
      <FormField
        icon={LockKeyhole}
        label="Password"
        name="password"
        type={showPassword ? 'text' : 'password'}
        autoComplete="current-password"
        minLength={8}
      >
        <button
          className="password-toggle"
          type="button"
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          aria-controls="password"
          onClick={() => setShowPassword((visible) => !visible)}
        >
          <PasswordIcon aria-hidden="true" />
        </button>
      </FormField>

      {/* Bouton Log in w lien bach t7ell Sign Up. */}
      <Button className="submit" type="submit">Log in</Button>
      <p className="auth-switch">Don't have an account? <a href="/signup">Create an account</a></p>
    </form>
  );
}
