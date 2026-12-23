import { HandCoins, SlidersHorizontal, UsersRound } from "lucide-react";

const signInIllustration = {
  src: "/images/room-illustration-green.png",
  width: 1752,
  height: 897,
};

const signUpIllustration = {
  src: "/images/l9adar-student-room.svg",
  width: 720,
  height: 585,
};

const benefits = [
  { Icon: UsersRound, label: "Find roommates" },
  { Icon: SlidersHorizontal, label: "Share preferences" },
  { Icon: HandCoins, label: "Compare budgets" },
];

export function HousingIntro({ signup = false })
{
  let illustration;

  if (signup)
  {
    illustration = signUpIllustration;
  }
  else
  {
    illustration = signInIllustration;
  }

  return (
    <section className="grid min-w-0 gap-5 lg:col-start-1 lg:row-start-1">
      <div className="h-56 rounded-3xl bg-background-secondary p-4 sm:h-72 lg:h-96 lg:p-7 xl:h-104">
        <img
          className="size-full object-contain saturate-75"
          aria-hidden="true"
          src={illustration.src}
          width={illustration.width}
          height={illustration.height}
        />
      </div>

      <header>
        <h2 className="font-display text-3xl sm:text-4xl xl:text-5xl leading-tight font-medium tracking-tight text-balance">
          Find someone you’d like to <em className="text-primary italic">live with.</em>
        </h2>
        <p className="mt-3 max-w-md lg:text-lg text-foreground-secondary">
          Invite a roommate to share your place or team up to find a home together.
        </p>
      </header>

      <div className="grid grid-cols-3 gap-3 border-t border-line pt-4">
        {benefits.map(({ Icon, label }) => (
          <div
            key={label}
            className="grid justify-items-center gap-2 text-center"
          >
            <span className="grid size-11 place-items-center rounded-xl bg-background-secondary text-primary">
              <Icon className="size-5" />
            </span>
            <b className="text-sm">{label}</b>
          </div>
        ))}
      </div>
    </section>
  );
}
