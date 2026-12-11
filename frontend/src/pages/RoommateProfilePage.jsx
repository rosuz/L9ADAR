import {
  ArrowLeft,
  BedDouble,
  Bookmark,
  CalendarDays,
  Cigarette,
  FileText,
  GraduationCap,
  House,
  MapPin,
  PawPrint,
  SlidersHorizontal,
  Sparkles,
  User,
  UserPlus,
  Users,
  UsersRound,
  Wallet,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { students } from "../mockData.js";

export function RoommateProfilePage()
{
  const { id } = useParams();
  const roommate = students.find((student) => student.id === Number(id));

  if (!roommate)
  {
    return (
      <section className="mx-auto w-full max-w-6xl px-6 py-8">
        <h1 className="text-2xl font-bold">Profile not found</h1>
        <Link to="/roommates" className="mt-4 inline-flex items-center gap-2 text-primary">
          <ArrowLeft size={18} aria-hidden="true" />
          Back to roommates
        </Link>
      </section>
    );
  }

  const initials = roommate.name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-8">
      <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <Link
            to="/roommates"
            className="flex items-center gap-2 text-sm font-medium"
          >
            <ArrowLeft size={18} aria-hidden="true" />
            Back to roommates
          </Link>
          <span className="rounded-full bg-roommate-accent/10 px-4 py-1 text-sm font-semibold text-forest">
            ROOMMATE PROFILE - {roommate.city.toUpperCase()}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-6 py-6 sm:gap-8">
          <div className="grid size-24 shrink-0 place-items-center rounded-2xl bg-roommate-accent/15 text-4xl font-bold text-forest sm:size-32 sm:text-5xl">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-bold">
              {roommate.name}, {roommate.age}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="flex items-center gap-2">
                <GraduationCap size={22} className="text-forest" aria-hidden="true" />
                {roommate.profession}
              </span>
              <span className="flex items-center gap-2 border-l border-border pl-3 sm:pl-5">
                <MapPin size={22} className="text-forest" aria-hidden="true" />
                {roommate.city}
              </span>
            </div>
            <span className="mt-3 inline-flex items-center gap-2 rounded-full bg-roommate-accent/15 px-4 py-2 font-medium text-forest">
              <House size={18} aria-hidden="true" />
              {roommate.hasPlace ? "Has a place" : "Looking for a place"}
            </span>
          </div>
          <button
            type="button"
            aria-label="Save profile"
            className="cursor-pointer rounded-xl border border-border p-3 text-forest transition-colors hover:bg-roommate-accent/10"
          >
            <Bookmark size={26} aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-y-4 rounded-xl bg-roommate-accent/10 py-4 lg:grid-cols-4 lg:divide-x lg:divide-border">
          <div className="flex items-center gap-2 p-3">
            <CalendarDays size={26} className="shrink-0 text-forest" aria-hidden="true" />
            <div>
              <p className="text-sm text-muted">Available from</p>
              <strong className="font-semibold">{roommate.moveIn}</strong>
            </div>
          </div>
          <div className="flex items-center gap-2 p-3">
            <Users size={26} className="shrink-0 text-forest" aria-hidden="true" />
            <div>
              <p className="text-sm text-muted">Current occupants</p>
              <strong className="font-semibold">{roommate.hasPlace ? "2 people" : "1 person"}</strong>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3">
            <BedDouble size={26} className="shrink-0 text-forest" aria-hidden="true" />
            <div>
              <p className="text-sm text-muted">Available spots</p>
              <strong className="font-semibold">{roommate.hasPlace ? "1 spot" : "Looking"}</strong>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3">
            <Wallet size={26} className="shrink-0 text-forest" aria-hidden="true" />
            <div>
              <p className="text-sm text-muted">Rent per person</p>
              <strong className="font-semibold">{roommate.budget.toLocaleString()} MAD</strong>
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-[45fr_55fr]">
          <div>
            <div className="rounded-2xl border border-border p-5">
              <h2 className="flex items-center gap-3 text-lg font-semibold text-forest">
                <User size={24} aria-hidden="true" />
                About me
              </h2>
              <p className="mt-3 text-foreground">
                I&apos;m respectful, organized and easy to live with. I&apos;m
                looking for a roommate with a compatible lifestyle.
              </p>
            </div>
            <div className="mt-5 rounded-2xl border border-border p-5">
              <h2 className="flex items-center gap-3 text-lg font-semibold text-forest">
                Languages
              </h2>
              <div className="mt-4 flex flex-wrap gap-3">
                {["Arabic", "French", "English"].map((language) => (
                  <span
                    key={language}
                    className="rounded-full bg-roommate-accent/15 px-5 py-2 font-semibold"
                  >
                    {language}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-5">
            <div className="rounded-2xl border border-border p-5">
              <h2 className="flex items-center gap-3 text-lg font-semibold text-forest">
                <House size={24} aria-hidden="true" />
                Housing details
              </h2>
              <div className="mt-3 flex items-center gap-3 border-b border-border pb-2">
                <MapPin size={20} className="text-forest" aria-hidden="true" />
                <span className="flex-1">Neighborhood</span>
                <span className="rounded-full bg-roommate-accent/15 px-5 py-1 text-sm font-semibold">
                  Agdal
                </span>
              </div>
              <div className="mt-3 flex items-center gap-3 border-b border-border pb-2">
                <Users size={20} className="text-forest" aria-hidden="true" />
                <span className="flex-1">Home atmosphere</span>
                <span className="rounded-full bg-roommate-accent/15 px-5 py-1 text-sm font-semibold">
                  {roommate.preferences.atmosphere}
                </span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <FileText size={20} className="shrink-0 text-forest" aria-hidden="true" />
                <span>Description</span>
                <p className="ml-auto mt-1 w-4/5 rounded-xl bg-roommate-accent/10 p-3 text-sm">
                  A comfortable and well-located home, ideal for students.
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-border p-5">
              <h2 className="flex items-center gap-3 text-lg font-semibold text-forest">
                <SlidersHorizontal size={24} aria-hidden="true" />
                Living preferences
              </h2>
              <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
                <Preference icon={Sparkles} label="Cleanliness" value={roommate.preferences.cleanliness} />
                <Preference icon={Users} label="Sociability" value={roommate.preferences.sociability} />
                <Preference icon={Cigarette} label="Smoking" value="No" />
                <Preference icon={UsersRound} label="Guests" value="Sometimes" />
                <Preference icon={PawPrint} label="Pets" value="No" />
              </div>
            </div>
          </div>

          <div className="col-span-full mt-1 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <button
              type="button"
              className="flex cursor-pointer items-center justify-center gap-3 rounded-xl border border-border py-3 font-semibold transition-colors hover:bg-roommate-accent/10"
            >
              <Bookmark size={20} aria-hidden="true" />
              Save Profile
            </button>
            <Link
              to="/messages"
              className="flex items-center justify-center gap-3 rounded-xl bg-forest py-3 font-semibold text-white transition-colors hover:bg-forest/90"
            >
              <UserPlus size={20} aria-hidden="true" />
              Connect
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function Preference({ icon: Icon, label, value })
{
  return (
    <div className="flex min-w-0 flex-col items-center gap-2 text-center">
      <Icon size={22} className="text-forest" aria-hidden="true" />
      <span className="text-sm">{label}</span>
      <span className="w-full rounded-full bg-roommate-accent/15 px-2 py-1 text-xs font-semibold">
        {value}
      </span>
    </div>
  );
}
