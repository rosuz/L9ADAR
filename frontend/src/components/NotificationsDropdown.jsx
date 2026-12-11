import { MessageCircle, UserCheck, UserPlus } from "lucide-react";

const notifications = [
  {
    title: "Invitation received",
    message: "Achraf sent you a connection request.",
    time: "5 minutes ago",
    Icon: UserPlus,
    unread: true,
  },
  {
    title: "Invitation accepted",
    message: "Yasmine accepted your invitation.",
    time: "1 hour ago",
    Icon: UserCheck,
    unread: true,
  },
  {
    title: "New message",
    message: "Mehdi sent you a message.",
    time: "2 hours ago",
    Icon: MessageCircle,
    unread: false,
  },
];

export function NotificationsDropdown()
{
  return (
    <section
      aria-label="Notifications"
      className="absolute right-0 top-full z-50 mt-3 w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-border bg-surface p-5 shadow-lg"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold text-forest">Notifications</h2>
        <button
          type="button"
          className="cursor-pointer text-sm font-medium text-roommate-accent hover:underline"
        >
          Mark all as read
        </button>
      </div>
      <div className="mt-5 flex items-center gap-3">
        <button
          type="button"
          className="cursor-pointer rounded-full bg-forest px-5 py-2 text-sm font-medium text-white"
        >
          All
        </button>
        <button
          type="button"
          className="cursor-pointer rounded-full bg-roommate-accent/10 px-5 py-2 text-sm font-medium text-muted"
        >
          Unread
        </button>
      </div>
      <div className="mt-4 border-t border-border">
        {notifications.map(({ title, message, time, Icon, unread }) => (
          <div
            key={title}
            className="flex items-start gap-3 border-b border-border py-4"
          >
            <span className="rounded-full bg-roommate-accent/10 p-3 text-forest">
              <Icon size={20} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-foreground">{title}</h3>
              <p className="mt-1 text-sm text-muted">{message}</p>
              <p className="mt-2 text-xs text-muted">{time}</p>
            </div>
            {unread && (
              <span
                aria-label="Unread"
                className="mt-2 size-2 shrink-0 rounded-full bg-roommate-accent"
              />
            )}
          </div>
        ))}
      </div>
      <div className="pt-4 text-center">
        <button
          type="button"
          className="w-full cursor-pointer rounded-lg py-2 text-sm font-semibold text-forest transition-colors hover:bg-roommate-accent/10"
        >
          View all notifications
        </button>
      </div>
    </section>
  );
}
