import {
  CalendarDays,
  CircleCheck,
  Eye,
  GraduationCap,
  Heart,
  House,
  MapPin,
  MessageCircle,
  Sparkles,
  Users,
  Volume2,
  Wallet,
} from "lucide-react";
import { Link } from "react-router-dom";
import { onboardingPaths } from "../onboarding.js";

export function RoommateCard({ roommate })
{
  const initials = roommate.name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <article className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
      <div className="flex items-start gap-4">
        <div className="grid size-16 shrink-0 place-items-center rounded-full bg-forest text-2xl font-semibold text-white">
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold text-foreground">
            {roommate.name}, {roommate.age}
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-sm">
            <span className="flex items-center gap-1">
              <MapPin size={15} aria-hidden="true" />
              {roommate.city}
            </span>
            <span className="flex items-center gap-1">
              <GraduationCap size={15} aria-hidden="true" />
              {roommate.profession}
            </span>
          </div>
          <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-border/50 px-3 py-1 text-xs">
            <House size={14} aria-hidden="true" />
            {roommate.hasPlace ? "Has a place" : "Looking for a place"}
          </span>
        </div>
        <div className="flex shrink-0 flex-col items-end justify-between self-stretch">
          <button
            type="button"
            aria-label={`Save ${roommate.name}'s profile`}
            aria-pressed={roommate.saved}
            className="grid size-9 cursor-pointer place-items-center rounded-full border border-border"
          >
            <Heart size={19} aria-hidden="true" />
          </button>
          <span className="rounded-full border border-roommate-accent/20 bg-roommate-accent/15 px-3 py-1 text-sm font-semibold text-forest">
            {roommate.matchscore}% Match
          </span>
        </div>
      </div>

      <hr className="mt-3 border-border" />

      <div className="grid grid-cols-2 divide-x divide-border py-4">
        <div className="flex items-center gap-3 pr-3">
          <Wallet size={20} aria-hidden="true" />
          <div>
            <p className="text-sm text-muted">Monthly rent</p>
            <strong className="text-lg font-semibold">
              {roommate.budget.toLocaleString()} MAD
            </strong>
          </div>
        </div>
        <div className="flex items-start gap-3 pl-4">
          <CalendarDays size={20} aria-hidden="true" />
          <div>
            <p className="text-sm text-muted">Move-in</p>
            <strong className="text-lg font-semibold">{roommate.moveIn}</strong>
          </div>
        </div>
      </div>

      <hr className="border-border" />

      <div className="space-y-3 py-4">
        <h3 className="font-semibold">Living preferences</h3>
        <div className="flex items-center gap-3">
          <Sparkles size={18} aria-hidden="true" />
          <span className="flex-1">Cleanliness</span>
          <span className="min-w-24 rounded-full border border-border bg-roommate-accent/10 px-3 py-1 text-center text-sm">
            {roommate.preferences.cleanliness}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Users size={18} aria-hidden="true" />
          <span className="flex-1">Sociability</span>
          <span className="min-w-24 rounded-full border border-border bg-roommate-accent/10 px-3 py-1 text-center text-sm">
            {roommate.preferences.sociability}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Volume2 size={18} aria-hidden="true" />
          <span className="flex-1">Home atmosphere</span>
          <span className="min-w-24 rounded-full border border-border bg-roommate-accent/10 px-3 py-1 text-center text-sm">
            {roommate.preferences.atmosphere}
          </span>
        </div>
      </div>

      <hr className="border-border" />

      <div className="flex items-center gap-3 py-4">
        <CircleCheck size={22} className="shrink-0 text-roommate-accent" aria-hidden="true" />
        <p className="text-sm text-muted">
          You share <strong>{roommate.sharedPreferences}</strong> living preferences.
        </p>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <Link
          to={`${onboardingPaths.roommates}/${roommate.id}`}
          className="flex items-center justify-center gap-2 rounded-xl border border-border py-3 font-medium transition-colors hover:bg-roommate-background"
        >
          <Eye size={20} aria-hidden="true" />
          View profile
        </Link>
        <Link
          to={onboardingPaths.messages}
          className="flex items-center justify-center gap-2 rounded-xl bg-forest py-3 font-medium text-white transition-colors hover:bg-forest/90"
        >
          <MessageCircle size={20} aria-hidden="true" />
          Message
        </Link>
      </div>
    </article>
  );
}
