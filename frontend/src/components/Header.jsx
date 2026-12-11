import { useState } from "react";
import { Bell } from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import { Button } from "./Button.jsx";
import { NotificationsDropdown } from "./NotificationsDropdown.jsx";
import { ProfileAvatar } from "./ProfileAvatar.jsx";
import { onboardingPaths } from "../onboarding.js";

const navLink =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-[.7rem] py-[.4rem] text-center text-sm font-medium text-foreground-secondary hover:bg-background-secondary hover:text-primary aria-[current=page]:bg-background-secondary aria-[current=page]:text-primary";
const accountLink = `${navLink} max-[761px]:px-[.45rem]`;

export function Header({ member, onLogOut })
{
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  let accountActions;
  if (member)
  {
    accountActions = (
      <>
        <div className="relative">
          <button
            type="button"
            aria-label="Notifications"
            aria-expanded={notificationsOpen}
            onClick={() => setNotificationsOpen(!notificationsOpen)}
            className="relative grid size-11 place-items-center rounded-lg bg-roommate-accent/10 text-forest transition-colors hover:bg-roommate-accent/20"
          >
            <Bell size={22} aria-hidden="true" />
            <span className="absolute right-2 top-2 size-2 rounded-full bg-roommate-accent" />
          </button>
          {notificationsOpen && <NotificationsDropdown />}
        </div>
        <NavLink
          to={onboardingPaths.myProfile}
          end
          className={`${accountLink} gap-[.35rem] hover:underline hover:underline-offset-[.18rem]`}
        >
          <ProfileAvatar
            name={member.name}
            className="size-5 bg-accent text-[.65rem] text-primary min-[901px]:size-7 min-[901px]:text-sm"
          />{" "}
          My profile
        </NavLink>
        <Button
          className={`${accountLink} cursor-pointer border border-line max-[761px]:px-[.7rem]`}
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
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line px-[.9rem] py-[.4rem] text-center text-sm font-semibold text-primary hover:bg-background-secondary max-[761px]:px-[.65rem]"
        >
          Create account
        </Link>
      </>
    );
  }

  return (
    <header className="border-b border-line bg-background [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-3 [&_a:focus-visible]:outline-primary [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-3 [&_button:focus-visible]:outline-primary">
      <nav
        className="mx-auto flex min-h-17 w-[min(calc(100%_-_clamp(2rem,11vw,10rem)),82rem)] items-center gap-[clamp(1rem,2.5vw,2.5rem)] max-[761px]:flex-wrap max-[761px]:gap-x-2 max-[761px]:gap-y-0 max-[761px]:py-[.35rem] max-[601px]:w-[calc(100%_-_2rem)] min-[901px]:min-h-19"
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
          {member && (
            <NavLink to={onboardingPaths.messages} className={navLink}>
              Messages
            </NavLink>
          )}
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
