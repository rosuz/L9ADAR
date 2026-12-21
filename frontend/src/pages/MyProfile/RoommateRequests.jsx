import { Link } from "react-router-dom";
import { Button } from "../../components/Button.jsx";
import { ProfileAvatar } from "../../components/ProfileAvatar.jsx";
import { panel, primaryButton, secondaryButton, sectionTitle } from "./profileClasses.js";

export function RoommateRequests({ requests = [] })
{
  let content;

  if (requests.length === 0)
  {
    content = (
      <p className="mt-2 text-sm text-foreground-secondary">
        No pending roommate requests.
      </p>
    );
  }
  else
  {
    content = (
      <ul className="mt-3 divide-y divide-line">
        {requests.map(({ id, requester }) => (
          <li
            key={id}
            className="flex flex-wrap items-center justify-between gap-3 py-3"
          >
            <div className="flex items-center gap-3">
              <ProfileAvatar photo={requester.avatar} />

              <div>
                <p className="text-sm font-semibold">
                  {requester.name}
                </p>

                <Link
                  to={`/roommates/${requester.id}`}
                  className="text-sm text-primary hover:underline"
                >
                  View profile
                </Link>
              </div>
            </div>

            <div className="flex gap-2 text-sm">
              <Button
                className={primaryButton}
                disabled
              >
                Accept
              </Button>

              <Button
                className={secondaryButton}
                disabled
              >
                Decline
              </Button>
            </div>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section className={`${panel} p-4 lg:p-7`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className={sectionTitle}>
          Roommate requests
        </h2>

        <span className="rounded-full bg-background-secondary px-2.5 py-1 text-xs font-medium text-foreground-secondary">
          {requests.length} pending
        </span>
      </div>

      {content}
    </section>
  );
}
