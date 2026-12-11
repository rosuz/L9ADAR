export function Conversation({ conversation, selected, onSelect })
{
  const initials = conversation.name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={`mt-4 flex w-full cursor-pointer items-center gap-4 rounded-xl p-3 text-left ${
        selected ? "bg-forest text-white" : "text-foreground hover:bg-roommate-background"
      }`}
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-roommate-accent/15 font-semibold">
        {initials}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{conversation.name}</span>
        <span className="block truncate text-sm">{conversation.lastMessage}</span>
      </span>
      <span className="shrink-0 text-xs">{conversation.time}</span>
    </button>
  );
}
