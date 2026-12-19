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
      className="scroll-mt-5 rounded-3xl bg-background-secondary p-5 sm:p-8 lg:p-10"
      id="how-it-works"
    >
      <h2
        className="font-display text-2xl lg:text-3xl leading-tight font-medium tracking-tight"
      >
        How it works
      </h2>
      <ol
        className="mt-6 grid gap-5 sm:grid-cols-3 lg:gap-10"
        role="list"
      >
        {steps.map(({ icon: StepIcon, title, description }) => (
          <li
            key={title}
            className="flex items-start gap-3"
          >
            <span
              className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary"
            >
              <StepIcon className="size-5" />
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
