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
  let background;

  if (signup)
  {
    illustration = signUpIllustration;
    background = "bg-[radial-gradient(ellipse_at_55%_28%,#426c52,#1d3e32_78%)]";
  }
  else
  {
    illustration = signInIllustration;
    background = "bg-[radial-gradient(ellipse_at_55%_35%,#f0f7ee,#e4eee5)]";
  }

  return (
    <section className="grid min-w-0 gap-[clamp(1rem,2.5vh,1.75rem)] [grid-area:visual]">
      <div
        className={`h-[clamp(19rem,45vh,27rem)] rounded-3xl p-[clamp(1rem,2.2vw,2rem)] max-[901px]:h-[clamp(11rem,58vw,20rem)] ${background}`}
      >
        <img
          className="block size-full object-contain"
          alt=""
          src={illustration.src}
          width={illustration.width}
          height={illustration.height}
        />
      </div>

      <header>
        <h2 className="text-[clamp(2rem,3.2vw,3rem)] leading-[1.05] font-bold tracking-[-.04em] text-balance max-[901px]:text-[clamp(1.75rem,5vw,2.5rem)]">
          Share your home with the right{" "}
          <em className="text-[#397158] not-italic">roommates.</em>
        </h2>
        <p className="mt-3 max-w-[48ch] text-[clamp(1rem,1.4vw,1.2rem)] leading-[1.45] text-[#5c6861]">
          Already found a place? Find 1–2 reliable roommates based on your
          criteria.
        </p>
      </header>

      <div className="grid grid-cols-3 border-t border-[#dce5de] max-[561px]:gap-[.4rem] max-[561px]:pb-2">
        {benefits.map(({ icon: Icon, label }) => (
          <div
            key={label}
            className="grid justify-items-center gap-[.55rem] border-[#dce5de] px-2 pt-6 text-center min-[561px]:not-first:border-l"
          >
            <span className="grid size-12 place-items-center rounded-full border border-[#b9cbbd] text-[#397158]">
              <Icon className="size-6 stroke-[1.8]" aria-hidden="true" />
            </span>
            <b className="text-[.95rem]">{label}</b>
          </div>
        ))}
      </div>
    </section>
  );
}
