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
  const { draft, errors, updateDraft, clearError, handleSubmit, sharingHousing } =
    useSignUpForm(onSignIn);

  let submitLabel;
  if (sharingHousing)
    submitLabel = "Continue to My profile";
  else
    submitLabel = "Continue to Roommates";

  return (
    <AuthPage signup>
      <AuthForm
        title="Create your account"
        titleId="signup-title"
        onSubmit={handleSubmit}
        noValidate
      >
        <div className="mb-4 grid gap-4">
          <FormField
            name="firstName"
            label="First name"
            autoComplete="given-name"
            defaultValue={draft.firstName}
            error={errors.firstName}
            onChange={updateDraft}
            showLabel
          />
          <FormField
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
            defaultValue={draft.email}
            error={errors.email}
            onChange={updateDraft}
            showLabel
          />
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
                onChange={() =>
                {
                  clearError("password");
                  clearError("confirmPassword");
                }}
                showLabel
              />
              <p
                className="mt-[.4rem] text-[.875rem] text-foreground-secondary"
                id="signup-password-hint"
              >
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
              onChange={() => clearError("confirmPassword")}
              showLabel
            />
          </div>
        </div>

        <AuthSubmitButton>{submitLabel}</AuthSubmitButton>
        <p className="mt-[.8rem] text-center text-foreground-secondary">
          Preview sign up. Your name will appear on My profile.
        </p>
        <AuthSwitchLink prompt="Already have an account?" to={onboardingPaths.login}>
          Log in
        </AuthSwitchLink>
      </AuthForm>
    </AuthPage>
  );
}
