import { useState } from "react";
import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import {
  AuthForm,
  AuthSubmitButton,
  AuthSwitchLink,
} from "../../components/AuthForm.jsx";
import { AuthPage } from "../../components/AuthPage.jsx";
import { FormField } from "../../components/FormField/FormField.jsx";
import { onboardingPaths } from "../../onboarding.js";
import { useSignInForm } from "./useSignInForm.js";

export function SignInPage({ onSignIn }) {
  const [showPassword, setShowPassword] = useState(false);
  const { error, handleSubmit } = useSignInForm(onSignIn);
  let PasswordIcon = Eye;
  let passwordType = "password";
  let passwordToggleLabel = "Show password";
  if (showPassword) {
    PasswordIcon = EyeOff;
    passwordType = "text";
    passwordToggleLabel = "Hide password";
  }

  return (
    <AuthPage>
      <AuthForm
        title="Welcome to L9aDar"
        onSubmit={handleSubmit}
      >
        <button
          type="button"
          className="min-h-14 w-full cursor-pointer rounded-xl border border-line bg-background font-semibold active:bg-background-secondary focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span
            className="mr-3 text-xl font-bold"
            aria-hidden="true"
          >
            G
          </span>
          Continue with Google
        </button>
        <p
          className="my-6 flex items-center gap-5 before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line"
        >
          <span className="font-semibold">or</span>
        </p>

        <div className="mb-4 grid gap-3">
          <FormField
            icon={Mail}
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
          />
          <FormField
            icon={LockKeyhole}
            label="Password"
            name="password"
            type={passwordType}
            autoComplete="current-password"
          >
            <button
              className="grid shrink-0 place-items-center self-stretch focus-visible:outline-2 focus-visible:outline-primary"
              type="button"
              aria-label={passwordToggleLabel}
              onClick={() => setShowPassword(!showPassword)}
            >
              <PasswordIcon className="size-6" />
            </button>
          </FormField>
        </div>

        <AuthSubmitButton>Log in</AuthSubmitButton>
        {error &&
          <p
            className="mt-3 text-center text-error"
            role="alert"
          >
            {error}
          </p>
        }
        <AuthSwitchLink prompt="Don't have an account?" to={onboardingPaths.signup}>
          Create an account
        </AuthSwitchLink>
      </AuthForm>
    </AuthPage>
  );
}
