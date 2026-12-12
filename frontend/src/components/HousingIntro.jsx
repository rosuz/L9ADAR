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
    <section className="grid min-w-0 gap-[clamp(1rem,2.5vh,1.75rem)] [grid-area:visual]">
      <div
        className="h-[clamp(19rem,45vh,27rem)] rounded-3xl bg-background-secondary p-[clamp(1rem,2.2vw,2rem)] max-[901px]:h-[clamp(11rem,58vw,20rem)]"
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
        <h2 className="font-display text-[clamp(2rem,3.2vw,3rem)] leading-[1.1] font-medium tracking-[-.04em] text-balance max-[901px]:text-[clamp(1.75rem,5vw,2.5rem)]">
          Share your home with the right{" "}
          <em className="text-primary italic">roommates.</em>
        </h2>
        <p className="mt-3 max-w-[48ch] text-[clamp(1rem,1.4vw,1.2rem)] leading-[1.45] text-foreground-secondary">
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
              <Icon className="size-5 stroke-[1.7]" aria-hidden="true" />
            </span>
            <b className="text-[.95rem]">{label}</b>
          </div>
        ))}
      </div>
    </section>
  );
}
