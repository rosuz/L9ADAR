import { UserRound } from "lucide-react";

export function ProfileAvatar({
  photo,
  className = "size-11 rounded-full bg-background-secondary text-foreground",
})
{
  let avatarContent;
  if (photo && photo !== "/media/default-avatar.png")
  {
    avatarContent = (
      <img
        className="size-full object-cover"
        src={photo}
        alt=""
      />
    );
  }
  else
  {
    avatarContent = <UserRound className="h-auto w-3/5 max-w-6 stroke-[1.8]" aria-hidden="true" />;
  }

  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden ${className}`}
    >
      {avatarContent}
    </span>
  );
}
