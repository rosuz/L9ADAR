import {
  AuthForm,
  AuthSubmitButton,
  AuthSwitchLink,
} from "../../components/AuthForm.jsx";
import { AuthPage } from "../../components/AuthPage.jsx";
import { FormField } from "../../components/FormField/FormField.jsx";
import { onboardingPaths } from "../../onboarding.js";
import { useSignUpForm } from "./useSignUpForm.js";

export function SignUpPage({ onSignIn })
{
  const { errors, handleSubmit } = useSignUpForm(onSignIn);

  return (
    <AuthPage signup>
      <AuthForm
        title="Create your account"
        onSubmit={handleSubmit}
        noValidate
      >
        <div className="mb-4 grid gap-3">
          <FormField
            name="firstName"
            label="First name"
            autoComplete="given-name"
            error={errors.firstName}
          />
          <FormField
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
            error={errors.email}
          />
          <div className="grid grid-cols-2 gap-3 max-[441px]:grid-cols-1">
            <div>
              <FormField
                label="Password"
                name="password"
                error={errors.password}
                type="password"
                autoComplete="new-password"
                minLength={8}
              />
              <p className="mt-[.4rem] text-[.875rem] text-foreground-secondary">
                Use at least 8 characters.
              </p>
            </div>
            <FormField
              label="Confirm password"
              name="confirmPassword"
              error={errors.confirmPassword}
              type="password"
              autoComplete="new-password"
              minLength={8}
            />
          </div>
        </div>

        <AuthSubmitButton>Continue to profile setup</AuthSubmitButton>
        {errors.form && (
          <p className="mt-[.8rem] text-center text-error" role="alert">
            {errors.form}
          </p>
        )}
        <AuthSwitchLink prompt="Already have an account?" to={onboardingPaths.login}>
          Log in
        </AuthSwitchLink>
      </AuthForm>
    </AuthPage>
  );
}
