import { useEffect } from "react";
import { HousingIntro } from "./HousingIntro.jsx";

export function AuthPage({ signup = false, children })
{
  useEffect(function updateTitle()
  {
    if (signup)
    {
      document.title = "Sign up — L9aDar";
    }
    else
    {
      document.title = "Log in — L9aDar";
    }
  }, [signup]);

  return (
    <div className="mx-auto w-full max-w-352 px-5 pb-6 sm:px-8 lg:px-14 lg:pb-10 xl:px-20">
      <div className="mx-auto mt-8 grid max-w-lg items-start gap-8 lg:mt-16 lg:max-w-none lg:grid-cols-[5fr_4fr] lg:gap-16">
        {children}
        <HousingIntro signup={signup} />
      </div>
    </div>
  );
}
