import { useState } from "react";
import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { AuthForm, AuthSubmitButton, AuthSwitchLink } from "../../components/AuthForm.jsx";
import { AuthPage } from "../../components/AuthPage.jsx";
import { FormField } from "../../components/FormField/FormField.jsx";
import { onboardingPaths } from "../../onboarding.js";
import { useSignInForm } from "./useSignInForm.js";

export function SignInPage({ onSignIn })
{
  const [showPassword, setShowPassword] = useState(false);
  const { error, handleSubmit } = useSignInForm(onSignIn);
  let PasswordIcon = Eye;
  let passwordType = "password";
  if (showPassword)
  {
    PasswordIcon = EyeOff;
    passwordType = "text";
  }

  return (
    <AuthPage>
      <AuthForm
        title="Welcome to L9aDar"
        onSubmit={handleSubmit}
      >
        <div className="mb-4 grid gap-3">
          <FormField
            Icon={Mail}
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
          />
          <FormField
            Icon={LockKeyhole}
            label="Password"
            name="password"
            type={passwordType}
            autoComplete="current-password"
          >
            <button
              className="grid shrink-0 place-items-center self-stretch focus-visible:outline-2 focus-visible:outline-primary"
              type="button"
              onClick={() => setShowPassword(!showPassword)}
            >
              <PasswordIcon className="size-6" />
            </button>
          </FormField>
        </div>

        <AuthSubmitButton>Log in</AuthSubmitButton>
        {error &&
          <p className="mt-3 text-center text-error">{error}</p>
        }
        <AuthSwitchLink
          prompt="Don't have an account?"
          to={onboardingPaths.signup}
        >
          Create an account
        </AuthSwitchLink>
      </AuthForm>
    </AuthPage>
  );
}
