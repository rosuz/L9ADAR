import { Link } from "react-router-dom";
import { Button } from "../../components/Button.jsx";
import { FormField } from "../../components/FormField/FormField.jsx";
import { useSignUpForm } from "./useSignUpForm.js";

export function SignUpForm() {
  const { values, errors, setValue, clearError, handleSubmit, submitLabel } =
    useSignUpForm();

  return (
    <form
      className="w-full min-w-0 pt-[clamp(2rem,8vh,5rem)] [grid-area:form] max-[901px]:pt-0"
      aria-labelledby="signup-title"
      onSubmit={handleSubmit}
      noValidate
    >
      {/* Titre dyal Sign Up. */}
      <header className="mb-7">
        <h1
          id="signup-title"
          className="text-[clamp(2.15rem,3.5vw,3.25rem)] leading-[1.05] font-bold tracking-[-.05em]"
        >
          Create your account
        </h1>
      </header>

      {/* Champs dyal smiya, email w password. */}
      <div className="mb-4 grid gap-4">
        <FormField
          name="firstName"
          label="First name"
          autoComplete="given-name"
          value={values.firstName ?? ""}
          error={errors.firstName}
          onChange={(event) => setValue("firstName", event.target.value)}
          showLabel
        />
        <FormField
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          value={values.email ?? ""}
          error={errors.email}
          onChange={(event) => setValue("email", event.target.value)}
          showLabel
        />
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
                clearError("password");
                clearError("confirmPassword");
              }}
              showLabel
            />
            <p
              className="mt-[.4rem] text-[.875rem] text-[#5c6861]"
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

      <Button
        className="min-h-14 w-full cursor-pointer rounded-[.8rem] font-semibold transition-[transform,background-color] duration-200 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#397158] bg-[#2d604b] text-white hover:bg-[#244b3c]"
        type="submit"
      >
        {submitLabel}
      </Button>
      <p className="mt-[.8rem] text-center text-[#4f5b54]">
        Preview sign up. Your name will appear on My profile.
      </p>
      <p className="mt-5 text-center text-[#606b64]">
        Already have an account?{" "}
        <Link
          className="font-bold text-[#2d604b] underline underline-offset-[.18rem] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#397158]"
          to="/login"
        >
          Log in
        </Link>
      </p>
    </form>
  );
}
