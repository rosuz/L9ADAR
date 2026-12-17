import { Link, NavLink } from "react-router-dom";
import { useState } from "react";
import { Bell } from "lucide-react";
import { Button } from "./Button.jsx";
import { ProfileAvatar } from "./ProfileAvatar.jsx";
import { onboardingPaths } from "../onboarding.js";
import Notification from "../features/notification/components/Notification";

const navLink =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-3 py-1.5 text-center text-sm font-medium text-foreground-secondary hover:bg-background-secondary hover:text-primary aria-[current=page]:bg-background-secondary aria-[current=page]:text-primary";
const accountLink = `${navLink} max-md:px-2`;

export function Header({ member, onLogOut, setupRequired,  
                        friendInvitations,
                        onAcceptFriend,
                        onDeclineFriend,
                        acceptedNotifications,
                        messageNotifications
})
{
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  const [readNotifications, setReadNotifications] = useState([]);

  let accountActions;
  if (member)
  {
    accountActions = (
      <>
        {!setupRequired && (
          <NavLink
            to={onboardingPaths.myProfile}
            className={`${accountLink} gap-1.5 hover:underline hover:underline-offset-3`}
          >
            <ProfileAvatar
              name={member.name}
              className="size-5 bg-accent text-xs text-primary lg:size-7 lg:text-sm"
            />{" "}
            My profile
          </NavLink>
        )}
        <Button
          className={`${accountLink} cursor-pointer border border-line max-md:px-3`}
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
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line px-3.5 py-1.5 text-center text-sm font-semibold text-primary hover:bg-background-secondary max-md:px-2.5"
        >
          Create account
        </Link>
      </>
    );
  }

  let logoPath = "/";
  if (setupRequired)
  {
    logoPath = onboardingPaths.profileSetup;
  }


  const hasUnread =
    friendInvitations.some(n => !readNotifications.includes("request-" + n.id)) ||
    acceptedNotifications.some(n => !readNotifications.includes("accepted-" + n.id)) ||
    messageNotifications.some(n => !readNotifications.includes("message-" + n.lastMessage.id));

  return (
    <header className="border-b border-line bg-background [&_:is(a,button):focus-visible]:outline-2 [&_:is(a,button):focus-visible]:outline-primary">
      <nav
        className="mx-auto w-full max-w-356 px-4 sm:px-8 lg:px-14 flex min-h-17 items-center gap-4 max-md:flex-wrap max-md:gap-x-2 max-md:gap-y-0 max-md:py-1.5 lg:gap-8 lg:min-h-19"
      >
        <Link to={logoPath}>
          <img
            className="h-10 w-auto lg:h-12"
            src="/images/L9aDar%20Housemate%20Logo.png"
            alt="L9aDar home"
            width={2172}
            height={724}
          />
        </Link>
        {!setupRequired && (
          <div className="flex items-center gap-1 max-md:order-1 max-md:w-full max-md:flex-wrap">
            <NavLink to="/" className={navLink}>
              Home
            </NavLink>
            {member && (
              <>
                <NavLink to={onboardingPaths.roommates} className={navLink}>
                  Roommates
                </NavLink>
                <NavLink to="/message" className={navLink}>
                  Messages
                </NavLink>
              </>
            )}
            <Link to="/#how-it-works" className={navLink}>
              How it works
            </Link>
          </div>
        )}
        <div className="ml-auto flex items-center gap-2 max-md:gap-0">
          {member && !setupRequired && (
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                aria-expanded={isNotificationsOpen}
                onClick={() => setIsNotificationsOpen((isOpen) => !isOpen)}
                className="relative rounded-xl bg-accent/10 p-3 text-forest hover:bg-accent/20"
              >
                <Bell size={24} />
                { hasUnread && (
                  <span className="absolute right-1 top-1 size-2.5 rounded-full bg-red-500" />)
                }
                </button>
              {isNotificationsOpen && <Notification 
                                            friendInvitations={friendInvitations}
                                            onAcceptFriend={onAcceptFriend}
                                            onDeclineFriend={onDeclineFriend}
                                            acceptedNotifications={acceptedNotifications}
                                            messageNotifications={messageNotifications}
                                            readNotifications={readNotifications}
                                            setReadNotifications={setReadNotifications}
                                            onClose={() => setIsNotificationsOpen(false)} />}
            </div>
          )}
          {accountActions}
        </div>
      </nav>
    </header>
  );
}
