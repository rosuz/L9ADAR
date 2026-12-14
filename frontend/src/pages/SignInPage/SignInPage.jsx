import { useRef, useState } from "react";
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

export function SignInPage({ onSignIn }) {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  let PasswordIcon = Eye;
  let passwordType = "password";
  let passwordToggleLabel = "Show password";
  if (showPassword) {
    PasswordIcon = EyeOff;
    passwordType = "text";
    passwordToggleLabel = "Hide password";
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting.current)
      return;

    const formData = new FormData(event.currentTarget);
    const email = formData.get("email").trim().toLowerCase();
    const password = formData.get("password");

    submitting.current = true;
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
        }),
      });
      if (!response.ok) {
        if (response.status === 401)
          setError("Invalid email or password.");
        else
          setError("Could not log in. Please try again.");
        return;
      }

      const { user, token } = (await response.json()) ?? {};
      if (!user || typeof token !== "string" || !token) {
        setError("Could not log in. Please try again.");
        return;
      }

      onSignIn({
        id: user.id,
        name: user.name,
        email: user.email,
        token,
      });
      navigate(onboardingPaths.roommates);
    }
    catch {
      setError("Could not log in. Please try again.");
    }
    finally {
      submitting.current = false;
    }
  }

  return (
    <AuthPage>
      <AuthForm
        title="Welcome to L9aDar"
        onSubmit={handleSubmit}
      >
        <button
          type="button"
          className="min-h-14 w-full cursor-pointer rounded-xl font-semibold active:bg-background-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary border border-line bg-background text-foreground shadow-sm shadow-foreground/10"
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
              className="grid shrink-0 place-items-center self-stretch bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              type="button"
              aria-label={passwordToggleLabel}
              onClick={() => setShowPassword(!showPassword)}
            >
              <PasswordIcon className="size-6 stroke-[1.8]" />
            </button>
          </FormField>
        </div>

        <AuthSubmitButton>Log in</AuthSubmitButton>
        {error && <p className="mt-3 text-center text-error" role="alert">{error}</p>}
        <AuthSwitchLink prompt="Don't have an account?" to={onboardingPaths.signup}>
          Create an account
        </AuthSwitchLink>
      </AuthForm>
    </AuthPage>
  );
}
