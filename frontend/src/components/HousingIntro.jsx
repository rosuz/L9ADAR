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
  { icon: UsersRound, label: "Find roommates" },
  { icon: SlidersHorizontal, label: "Filter by criteria" },
  { icon: HandCoins, label: "Share the rent" },
];

export function HousingIntro({ signup = false })
{
  let illustration;

  if (signup)
    illustration = signUpIllustration;
  else
    illustration = signInIllustration;

  return (
    <section className="grid min-w-0 gap-5 lg:col-start-1 lg:row-start-1">
      <div
        className="h-56 rounded-3xl bg-background-secondary p-4 sm:h-72 lg:h-96 lg:p-7 xl:h-104"
      >
        <img
          className="block size-full object-contain saturate-75"
          alt=""
          src={illustration.src}
          width={illustration.width}
          height={illustration.height}
        />
      </div>

      <header>
        <h2 className="font-display text-3xl sm:text-4xl xl:text-5xl leading-tight font-medium tracking-tight text-balance">
          Share your home with the right{" "}
          <em className="text-primary italic">roommates.</em>
        </h2>
        <p className="mt-3 max-w-[48ch] text-base lg:text-lg leading-normal text-foreground-secondary">
          Already found a place? Find 1–2 reliable roommates based on your
          criteria.
        </p>
      </header>

      <div className="grid grid-cols-3 gap-3 border-t border-line pt-4">
        {benefits.map(({ icon: Icon, label }) => (
          <div
            key={label}
            className="grid justify-items-center gap-2 text-center"
          >
            <span className="grid size-11 place-items-center rounded-xl bg-background-secondary text-primary">
              <Icon className="size-5 stroke-[1.7]" />
            </span>
            <b className="text-sm">{label}</b>
          </div>
        ))}
      </div>
    </section>
  );
}
