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
      className="w-full min-w-0 pt-[clamp(.5rem,3vh,2rem)] [grid-area:form] max-[901px]:pt-0"
      onSubmit={onSubmit}
      aria-labelledby={titleId}
      noValidate={noValidate}
    >
      <header className="mb-7">
        <h1
          id={titleId}
          className="font-display text-[clamp(2.15rem,3.5vw,3.25rem)] leading-[1.08] font-medium tracking-[-.04em] text-balance"
        >
          {title}
        </h1>
        {subtitle && (
          <p className="mt-[.7rem] text-[1.1rem] text-foreground-secondary">
            {subtitle}
          </p>
        )}
      </header>
      {children}
    </form>
  );
}

export function AuthSubmitButton({ children, disabled })
{
  return (
    <Button
      type="submit"
      disabled={disabled}
      className="min-h-14 w-full cursor-pointer rounded-[.8rem] font-semibold transition-[transform,background-color] duration-200 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary bg-primary text-background hover:bg-primary-hover"
    >
      {children}
    </Button>
  );
}

export function AuthSwitchLink({ prompt, to, children })
{
  return (
    <p className="mt-5 text-center text-foreground-secondary">
      {prompt}{" "}
      <Link
        to={to}
        className="font-bold text-primary underline underline-offset-[.18rem] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        {children}
      </Link>
    </p>
  );
}
