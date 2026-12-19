import { UserRound } from "lucide-react";

export function ProfileAvatar({
  photo,
  className = "size-11 rounded-full bg-background-secondary text-foreground",
})
{
  let avatarContent;
  if (photo && photo !== "/media/default-avatar.png")
  {
    let photoSource = photo;
    if (photo.startsWith("/media/avatar-"))
    {
      photoSource = photo.replace("/media/", "/media/avatars/");
    }

    avatarContent = (
      <img
        className="size-full object-cover"
        src={photoSource}
        alt=""
        onError={(event) => {
          const image = event.currentTarget;
          if (photoSource !== photo && image.getAttribute("src") === photoSource)
          {
            image.src = photo;
          }
        }}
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
