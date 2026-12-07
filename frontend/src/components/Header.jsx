import { Link, NavLink } from "react-router-dom";
import { Button } from "./Button.jsx";
import { ProfileAvatar } from "./ProfileAvatar.jsx";
import { onboardingPaths } from "../onboarding.js";

const navLink =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-[.7rem] py-[.4rem] text-center text-sm font-medium hover:bg-[#dbece1] hover:text-[#164737] aria-[current=page]:bg-[#dbece1] aria-[current=page]:text-[#164737]";
const accountLink = `${navLink} max-[761px]:px-[.45rem]`;

export function Header({ member, onLogOut })
{
  let accountActions;
  if (member)
  {
    accountActions = (
      <>
        <NavLink
          to={onboardingPaths.myProfile}
          end
          className={`${accountLink} gap-[.35rem] text-[#244b3c] hover:underline hover:underline-offset-[.18rem]`}
        >
          <ProfileAvatar
            name={member.name}
            className="size-5 bg-[#244b3c] text-[.65rem] text-white min-[901px]:size-7 min-[901px]:text-sm"
          />{" "}
          My profile
        </NavLink>
        <Button
          className={`${accountLink} cursor-pointer border border-[#d4e4da] text-[#164737] max-[761px]:px-[.7rem]`}
          onClick={onLogOut}
        >
          Log out
        </Button>
      </>
    );
  }
  else
  {
    accountActions = (
      <>
        <Link to={onboardingPaths.login} className={accountLink}>
          Log in
        </Link>
        <Link
          to={onboardingPaths.signup}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#164737] px-[.9rem] py-[.4rem] text-center text-sm font-medium text-white hover:bg-[#10392c] max-[761px]:px-[.65rem]"
        >
          Create account
        </Link>
      </>
    );
  }

  return (
    <header className="border-b border-[#d4e4da] bg-[#faf7f2] [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-3 [&_a:focus-visible]:outline-[#164737] [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-3 [&_button:focus-visible]:outline-[#164737]">
      <nav
        className="mx-auto flex min-h-17 w-[min(calc(100%_-_clamp(2rem,8vw,7.5rem)),90rem)] items-center gap-[clamp(1rem,2.5vw,2.5rem)] max-[761px]:flex-wrap max-[761px]:gap-x-2 max-[761px]:gap-y-0 max-[761px]:py-[.35rem] min-[901px]:min-h-19"
        aria-label="Main navigation"
      >
        <Link to="/">
          <img
            className="block h-10 w-auto min-[901px]:h-12"
            src="/images/L9aDar%20Housemate%20Logo.png"
            alt="L9aDar home"
            width={2172}
            height={724}
          />
        </Link>
        <div className="flex items-center gap-1 max-[761px]:order-1 max-[761px]:w-full max-[761px]:flex-wrap">
          <NavLink to="/" end className={navLink}>
            Home
          </NavLink>
          <NavLink to={onboardingPaths.roommates} end className={navLink}>
            Roommates
          </NavLink>
          <Link to="/#how-it-works" className={navLink}>
            How it works
          </Link>
        </div>
        <div className="ml-auto flex items-center gap-[.55rem] max-[761px]:gap-0">
          {accountActions}
        </div>
      </nav>
    </header>
  );
}
