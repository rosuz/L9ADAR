import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import {
  AuthForm,
  AuthSubmitButton,
  AuthSwitchLink,
} from "../../components/AuthForm.jsx";
import { AuthPage } from "../../components/AuthPage.jsx";
import { FormField } from "../../components/FormField/FormField.jsx";
import { onboardingPaths } from "../../onboarding.js";

export function SignInPage({ onSignIn })
{
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  let PasswordIcon = Eye;
  let passwordType = "password";
  let passwordToggleLabel = "Show password";
  if (showPassword)
  {
    PasswordIcon = EyeOff;
    passwordType = "text";
    passwordToggleLabel = "Hide password";
  }

  async function handleSubmit(event)
  {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const email = formData.get("email").trim().toLowerCase();
    const password = formData.get("password");

    let session;
    try
    {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
        }),
      });
      if (!response.ok)
        return;

      session = await response.json();
    }
    catch
    {
      return;
    }

    const { user, token } = session ?? {};
    if (!user || typeof token !== "string" || !token)
      return;

    onSignIn({
      id: user.id,
      name: user.name,
      email: user.email,
      token,
    });
    navigate(onboardingPaths.roommates);
  }

  return (
    <AuthPage>
      <AuthForm
        title="Welcome to L9aDar"
        titleId="signin-title"
        subtitle="Preview access to Roommates"
        onSubmit={handleSubmit}
      >
        <button
          type="button"
          className="min-h-14 w-full cursor-pointer rounded-[.8rem] font-semibold transition-[transform,background-color] duration-200 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary border border-line bg-background text-foreground shadow-sm shadow-foreground/10"
        >
          <span
            className="mr-3 text-xl font-bold"
            aria-hidden="true"
          >
            G
          </span>
          Continue with Google
        </button>
        <p className="my-6 flex items-center gap-[1.2rem] before:h-px before:flex-1 before:bg-line before:content-[''] after:h-px after:flex-1 after:bg-line after:content-['']">
          <span className="font-semibold">or</span>
        </p>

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
          minLength={8}
        >
          <button
            className="grid shrink-0 place-items-center self-stretch bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            type="button"
            aria-label={passwordToggleLabel}
            aria-controls="password"
            onClick={() => setShowPassword(!showPassword)}
          >
            <PasswordIcon className="size-6 stroke-[1.8]" aria-hidden="true" />
          </button>
        </FormField>

        <AuthSubmitButton>Log in</AuthSubmitButton>
        <AuthSwitchLink prompt="Don't have an account?" to={onboardingPaths.signup}>
          Create an account
        </AuthSwitchLink>
      </AuthForm>
    </AuthPage>
  );
}
