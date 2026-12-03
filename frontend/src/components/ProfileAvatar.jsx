import { UserRound } from 'lucide-react';

export function ProfileAvatar({ name = '', photo, className = '', alt = '', onPhotoError }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join('').toUpperCase();

  return (
    <span className={`avatar ${className}`}>
      {/* Tswira ila kayna, initiales wla icone ila ma kaynach. */}
      {photo ? <img src={photo} alt={alt} onError={onPhotoError} /> : <span aria-hidden="true">{initials || <UserRound />}</span>}
    </span>
  );
}
