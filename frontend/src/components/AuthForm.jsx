import { Link } from "react-router-dom";
import { Button } from "./Button.jsx";

export function AuthForm({
  title,
  titleId,
  subtitle,
  onSubmit,
  noValidate,
  children,
})
{
  return (
    <form
      className="w-full min-w-0 pt-[clamp(2rem,8vh,5rem)] [grid-area:form] max-[901px]:pt-0"
      onSubmit={onSubmit}
      aria-labelledby={titleId}
      noValidate={noValidate}
    >
      <header className="mb-7">
        <h1
          id={titleId}
          className="text-[clamp(2.15rem,3.5vw,3.25rem)] leading-[1.05] font-bold tracking-[-.05em]"
        >
          {title}
        </h1>
        {subtitle && (
          <p className="mt-[.7rem] text-[1.1rem] text-[#657069]">
            {subtitle}
          </p>
        )}
      </header>
      {children}
    </form>
  );
}

export function AuthSubmitButton({ children })
{
  return (
    <Button
      type="submit"
      className="min-h-14 w-full cursor-pointer rounded-[.8rem] font-semibold transition-[transform,background-color] duration-200 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#397158] bg-[#2d604b] text-white hover:bg-[#244b3c]"
    >
      {children}
    </Button>
  );
}

export function AuthSwitchLink({ prompt, to, children })
{
  return (
    <p className="mt-5 text-center text-[#606b64]">
      {prompt}{" "}
      <Link
        to={to}
        className="font-bold text-[#2d604b] underline underline-offset-[.18rem] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#397158]"
      >
        {children}
      </Link>
    </p>
  );
}
