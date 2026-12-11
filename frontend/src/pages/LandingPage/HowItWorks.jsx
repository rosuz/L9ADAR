import { MessageCircleMore, Send, UsersRound } from "lucide-react";

const steps = [
  {
    icon: UsersRound,
    title: "Explore profiles",
    description: "Find people who share your living habits.",
  },
  {
    icon: Send,
    title: "Send a request",
    description: "Say hello with a short introduction.",
  },
  {
    icon: MessageCircleMore,
    title: "Start chatting",
    description: "Once they accept, get to know each other.",
  },
];

export function HowItWorks()
{
  return (
    <section
      className="scroll-mt-5 rounded-3xl bg-background-secondary p-[clamp(1.25rem,3vw,2.75rem)]"
      id="how-it-works"
      aria-labelledby="how-title"
    >
      <h2
        id="how-title"
        className="font-display text-[clamp(1.5rem,2.3vw,2rem)] leading-tight font-medium tracking-[-.025em]"
      >
        How it works
      </h2>
      <ol
        className="mt-6 grid list-none grid-cols-3 gap-[clamp(1.25rem,3vw,3rem)] max-[640px]:grid-cols-1"
        role="list"
      >
        {steps.map(({ icon: StepIcon, title, description }) => (
          <li
            key={title}
            className="flex items-start gap-3"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary">
              <StepIcon className="size-5 stroke-[1.7]" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base leading-snug font-semibold">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-foreground-secondary">
                {description}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
