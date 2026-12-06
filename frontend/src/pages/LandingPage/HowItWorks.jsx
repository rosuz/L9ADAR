import { Mail, MessageCircleMore, UsersRound } from "lucide-react";

const steps = [
  {
    icon: UsersRound,
    title: "Explore profiles",
    description: "See how people like to live.",
  },
  {
    icon: Mail,
    title: "Send a request",
    description: "Introduce yourself with a short message.",
  },
  {
    icon: MessageCircleMore,
    title: "Start chatting",
    description: "Once they accept, you can keep talking.",
  },
];

export function HowItWorks() {
  return (
    <section
      className="mx-[clamp(-1rem,-1vw,-.65rem)] scroll-mt-5 rounded-3xl bg-[#e8eee4] p-[clamp(1.25rem,2.75vw,2.75rem)] max-[801px]:mx-0"
      id="how-it-works"
      aria-labelledby="how-title"
    >
      <h2
        id="how-title"
        className="text-[clamp(1.5rem,2vw,1.75rem)] leading-[1.15] font-bold tracking-[-.025em]"
      >
        How it works
      </h2>
      <ol
        className="mt-[clamp(1rem,2vw,2rem)] grid list-none grid-cols-3 max-[801px]:grid-cols-1"
        role="list"
      >
        {steps.map(({ icon: StepIcon, title, description }) => (
          <li
            key={title}
            className="flex items-start gap-[clamp(.9rem,2vw,2rem)] border-[#c5d5c8] px-[clamp(1rem,2.7vw,2.75rem)] py-[.6rem] first:pl-0 last:pr-0 min-[801px]:not-first:border-l max-[801px]:px-0 max-[801px]:py-[.9rem] max-[801px]:not-first:border-t max-[801px]:last:pb-0"
          >
            <StepIcon
              className="h-auto w-[clamp(2rem,3.9vw,3.75rem)] shrink-0 stroke-[1.5] text-[#164737]"
              aria-hidden="true"
            />
            <div>
              <h3 className="text-lg leading-[1.2] font-bold">{title}</h3>
              <p className="mt-[.45rem] text-[1rem] leading-[1.4] text-[#46504a]">
                {description}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
