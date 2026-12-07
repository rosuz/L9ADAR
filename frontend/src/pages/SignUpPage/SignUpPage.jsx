import { useEffect } from "react";
import { HousingIntro } from "../../components/HousingIntro.jsx";
import { SignUpForm } from "./SignUpForm.jsx";

export function SignUpPage() {
  useEffect(() => {
    document.title = "Sign up — L9aDar";
  }, []);

  return (
    <div
      className='mt-[clamp(2rem,8vh,5rem)] grid grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] items-start gap-[clamp(2.5rem,6vw,6rem)] self-start [grid-template-areas:"visual_form"] max-[901px]:mt-[clamp(1.5rem,4vh,2.75rem)] max-[901px]:w-[min(100%,32rem)] max-[901px]:grid-cols-1 max-[901px]:gap-8 max-[901px]:justify-self-center max-[901px]:[grid-template-areas:"form"_"visual"]'
      lang="en"
    >
      {/* Formulaire bach ybda l-user onboarding. */}
      <SignUpForm />
      {/* Tswira dyal Sign Up 7da l-formulaire. */}
      <HousingIntro signup />
    </div>
  );
}
