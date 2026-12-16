import { Link } from "react-router-dom";
import { Button } from "./Button.jsx";

export function AuthForm({
  title,
  onSubmit,
  noValidate,
  children,
})
{
  return (
    <form
      className="w-full min-w-0 lg:col-start-2 lg:row-start-1 lg:pt-6"
      onSubmit={onSubmit}
      noValidate={noValidate}
    >
      <h1
        className="mb-7 font-display text-4xl leading-none lg:text-5xl font-medium tracking-tight text-balance"
      >
        {title}
      </h1>
      {children}
    </form>
  );
}

export function AuthSubmitButton({ children })
{
  return (
    <Button
      type="submit"
      className="min-h-14 w-full cursor-pointer rounded-xl font-semibold bg-primary text-background hover:bg-primary-hover active:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary"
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
        className="font-bold text-primary underline focus-visible:outline-2 focus-visible:outline-primary"
      >
        {children}
      </Link>
    </p>
  );
}
