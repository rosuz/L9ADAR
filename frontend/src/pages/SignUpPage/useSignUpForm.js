import { useNavigate, useSearchParams } from "react-router-dom";
import {
  housingEditPath,
  onboardingPaths,
  saveDraft,
  useOnboardingForm,
} from "../../onboarding.js";

export function useSignUpForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sharingHousing = searchParams.get("housing") === "found";
  const { values, errors, validate, setValue, clearError } =
    useOnboardingForm("signup");

  function handleSubmit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const mismatch = data.get("password") !== data.get("confirmPassword");
    if (
      !validate(event.currentTarget, {
        confirmPassword: mismatch ? "Passwords don’t match." : "",
      })
    )
      return;

    const firstName = data.get("firstName").trim();
    const email = data.get("email").trim();
    saveDraft("signup", { firstName, email });
    saveDraft("demoAccount", { name: firstName, email: email.toLowerCase() });
    saveDraft("session", {
      active: true,
      name: firstName,
      email: email.toLowerCase(),
    });
    navigate(sharingHousing ? housingEditPath : onboardingPaths.roommates);
  }

  const submitLabel = sharingHousing
    ? "Continue to My profile"
    : "Continue to Roommates";
  return { values, errors, setValue, clearError, handleSubmit, submitLabel };
}
