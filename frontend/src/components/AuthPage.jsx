import { useEffect } from "react";
import { HousingIntro } from "./HousingIntro.jsx";

export function AuthPage({ signup = false, children })
{
  useEffect(() =>
  {
    if (signup)
      document.title = "Sign up — L9aDar";
    else
      document.title = "Log in — L9aDar";
  }, [signup]);

  let language;
  if (signup)
    language = "en";

  return (
    <main className="mx-auto grid max-w-352 grid-cols-1 px-[clamp(1.5rem,5vw,5.5rem)] pb-[clamp(1.5rem,3vw,3rem)] max-[561px]:px-5 max-[561px]:pb-5">
      <div
        className='mt-[clamp(2rem,8vh,5rem)] grid grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] items-start gap-[clamp(2.5rem,6vw,6rem)] self-start [grid-template-areas:"visual_form"] max-[901px]:mt-[clamp(1.5rem,4vh,2.75rem)] max-[901px]:w-[min(100%,32rem)] max-[901px]:grid-cols-1 max-[901px]:gap-8 max-[901px]:justify-self-center max-[901px]:[grid-template-areas:"form"_"visual"]'
        lang={language}
      >
        {children}
        <HousingIntro signup={signup} />
      </div>
    </main>
  );
}
