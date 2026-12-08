import { UserRound } from "lucide-react";

export function ProfileAvatar({
  name = "",
  photo,
  className = "size-11 bg-background-secondary text-foreground",
  alt = "",
  onPhotoError,
})
{
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join("")
    .toUpperCase();

  let avatarContent;
  if (photo)
  {
    avatarContent = (
      <img
        className="block size-full object-cover"
        src={photo}
        alt={alt}
        onError={onPhotoError}
      />
    );
  }
  else
  {
    avatarContent = (
      <span className="grid place-items-center" aria-hidden="true">
        {initials || <UserRound className="size-6 stroke-[1.8]" />}
      </span>
    );
  }

  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full font-semibold ${className}`}
    >
      {avatarContent}
    </span>
  );
}
