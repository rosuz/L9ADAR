import { useEffect } from 'react';
import { ArrowRight, Mail, MessageCircleMore, UsersRound } from 'lucide-react';
import { Button } from '../components/Button.jsx';
import { Link } from 'react-router-dom';
import { housingEditPath, onboardingPaths } from '../onboarding.js';

const steps = [
  {
    icon: UsersRound,
    title: 'Explore profiles',
    description: 'See how people like to live.',
  },
  {
    icon: Mail,
    title: 'Send a request',
    description: 'Introduce yourself with a short message.',
  },
  {
    icon: MessageCircleMore,
    title: 'Start chatting',
    description: 'Once they accept, you can keep talking.',
  },
];

export function LandingPage({ member }) {
  const housingPath = member ? housingEditPath : `${onboardingPaths.signup}?housing=found`;

  useEffect(() => { document.title = 'Find the right roommate — L9aDar'; }, []);

  return (
    <div className="pb-[clamp(1.5rem,3vw,3rem)]">
      <main className="mx-auto w-[min(calc(100%_-_clamp(2rem,11vw,10rem)),82rem)] max-[601px]:w-[calc(100%_-_2rem)]">
        <section className="grid grid-cols-[minmax(0,3fr)_minmax(0,5fr)] items-center gap-[clamp(1.75rem,3vw,3.25rem)] py-[clamp(2rem,3.5vw,3.5rem)] max-[801px]:grid-cols-1" aria-labelledby="landing-title">
          <div>
            {/* 2. Titre */}
            <h1 id="landing-title" className="text-[clamp(2rem,3.5vw,3rem)] leading-[1.08] font-bold tracking-[-.04em]">Find the right roommate.</h1>

            {/* 3. Paragraphe */}
            <p className="mt-[clamp(1rem,1.8vw,1.75rem)] max-w-[42ch] text-[1rem] leading-[1.45] text-[#46504a]">
              Meet someone to look for a home with, or find a roommate for the place you already have.
            </p>

            {/* 4. Liens l Roommates w logement */}
            <div className="mt-[clamp(1.25rem,2.75vw,2.5rem)] grid justify-items-start gap-[clamp(.65rem,1.6vw,1.5rem)]">
              <Button className="inline-flex min-h-12 items-center gap-3 rounded-2xl bg-[#164737] px-[clamp(1.15rem,2.25vw,2.15rem)] py-[clamp(.7rem,1vw,1rem)] text-[1rem] font-semibold text-white hover:bg-[#244b3c] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#164737]" to={onboardingPaths.roommates}>
                Explore roommates <ArrowRight className="size-[1.2em] shrink-0 stroke-[1.8]" aria-hidden="true" />
              </Button>
              <Link className="inline-flex min-h-11 items-center text-[1rem] font-semibold underline underline-offset-[.22em] hover:text-[#164737] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#164737]" to={housingPath}>Already have a place to share?</Link>
            </div>
          </div>

          {/* 5. Blassa dyal tswira */}
          <div className="aspect-[1.63] rounded-3xl border border-[#d4e4da] bg-[#eaf0e5] max-[801px]:aspect-[2/1]" aria-hidden="true" />
        </section>

        {/* 6. How it works */}
        <section className="mx-[clamp(-1rem,-1vw,-.65rem)] scroll-mt-5 rounded-3xl bg-[#e8eee4] p-[clamp(1.25rem,2.75vw,2.75rem)] max-[801px]:mx-0" id="how-it-works" aria-labelledby="how-title">
          <h2 id="how-title" className="text-[clamp(1.5rem,2vw,1.75rem)] leading-[1.15] font-bold tracking-[-.025em]">How it works</h2>
          <ol className="mt-[clamp(1rem,2vw,2rem)] grid list-none grid-cols-3 max-[801px]:grid-cols-1" role="list">
            {steps.map(({ icon: StepIcon, title, description }) => (
              <li key={title} className="flex items-start gap-[clamp(.9rem,2vw,2rem)] border-[#c5d5c8] px-[clamp(1rem,2.7vw,2.75rem)] py-[.6rem] first:pl-0 last:pr-0 min-[801px]:not-first:border-l max-[801px]:px-0 max-[801px]:py-[.9rem] max-[801px]:not-first:border-t max-[801px]:last:pb-0">
                <StepIcon className="h-auto w-[clamp(2rem,3.9vw,3.75rem)] shrink-0 stroke-[1.5] text-[#164737]" aria-hidden="true" />
                <div>
                  <h3 className="text-lg leading-[1.2] font-bold">{title}</h3>
                  <p className="mt-[.45rem] text-[1rem] leading-[1.4] text-[#46504a]">{description}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </div>
  );
}
