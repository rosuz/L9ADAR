import { UserRound } from "lucide-react";

export function ProfileAvatar({
  name = "",
  photo,
  className = "size-11 bg-[#244b3c] text-white",
  alt = "",
  onPhotoError,
}) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join("")
    .toUpperCase();

  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full font-semibold ${className}`}
    >
      {photo ? (
        <img
          className="block size-full object-cover"
          src={photo}
          alt={alt}
          onError={onPhotoError}
        />
      ) : (
        <span className="grid place-items-center" aria-hidden="true">
          {initials || <UserRound className="size-6 stroke-[1.8]" />}
        </span>
      )}
    </span>
  );
}
