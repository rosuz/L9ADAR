import { useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from './Button.jsx';

export function OnboardingStep({ title, intro, step, backTo, backLabel = 'Back', action, onSubmit, children, wide = false }) {
  const Container = onSubmit ? 'form' : 'section';
  const { state } = useLocation();
  const navigate = useNavigate();
  const previousPath = state?.onboardingFrom;
  const heading = useRef(null);

  useEffect(() => {
    document.title = `${title} — L9aDar`;
    if (previousPath) heading.current.focus({ preventScroll: true });
  }, [previousPath, title]);

  function handleBack(event) {
    if (!previousPath || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(-1);
  }

  return (
    <Container className={`my-[clamp(1.5rem,5vh,3rem)] min-w-0 self-start justify-self-center rounded-3xl border border-[#d4ded7] bg-white p-[clamp(1.25rem,4vw,2.5rem)] shadow-[0_.35rem_1rem_rgb(34_64_50_/_6%)] ${wide ? 'w-[min(100%,58rem)] wrap-anywhere' : 'w-[min(100%,42rem)]'}`} lang="en" aria-labelledby="onboarding-title" {...(onSubmit && { onSubmit, noValidate: true })}>
      <Link className="mb-6 inline-flex items-center gap-[.4rem] font-semibold text-[#2d604b] underline underline-offset-[.18rem] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#397158]" to={previousPath ?? backTo} onClick={handleBack}>
        <ArrowLeft className="size-[1.1rem] stroke-[1.8]" aria-hidden="true" /> {backLabel}
      </Link>
      <header className={wide ? 'border-b border-[#dce5de] pb-5' : 'mb-7'}>
        {step && <p className="mb-2 text-[.8rem] font-bold tracking-[.045em] text-[#657069] uppercase">{step}</p>}
        <h1 id="onboarding-title" ref={heading} tabIndex={-1} className={`leading-[1.05] font-bold tracking-[-.05em] focus:outline-none ${wide ? 'text-[clamp(1.5rem,3vw,2.2rem)]' : 'text-[clamp(2.15rem,3.5vw,3.25rem)]'}`}>{title}</h1>
        {intro && <p className="mt-[.7rem] text-[1.1rem] text-[#657069]">{intro}</p>}
      </header>
      {children}
      {action && (
        <footer className="grid justify-items-end border-t border-[#dce5de] pt-4 max-[521px]:justify-items-stretch">
          <Button className="flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-[.8rem] bg-[#2d604b] px-[1.1rem] font-semibold text-white transition-[transform,background-color] duration-200 hover:bg-[#244b3c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#397158] active:translate-y-px" type="submit">
            {action} <ArrowRight className="size-[1.1rem] stroke-[1.8]" aria-hidden="true" />
          </Button>
        </footer>
      )}
    </Container>
  );
}
