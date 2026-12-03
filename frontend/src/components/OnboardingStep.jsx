import { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from './Button.jsx';
import '../styles/OnboardingStep.css';

export function OnboardingStep({ title, intro, step, backTo, backLabel = 'Back', action, onSubmit, children, className = '' }) {
  const Container = onSubmit ? 'form' : 'section';
  const previousPath = window.history.state?.onboardingFrom;
  const heading = useRef(null);

  useEffect(() => {
    document.title = `${title} — L9aDar`;
    if (previousPath) heading.current.focus({ preventScroll: true });
  }, [previousPath, title]);

  return (
    <Container className={`auth-form onboarding-card ${className}`} lang="en" aria-labelledby="onboarding-title" {...(onSubmit && { onSubmit, noValidate: true })}>
      {/* Retour l page li fatet wla l-route backTo. */}
      <a className="onboarding-back" href={previousPath ?? backTo} onClick={(event) => {
        if (!previousPath || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        window.history.back();
      }}>
        <ArrowLeft aria-hidden="true" /> {backLabel}
      </a>
      {/* Titre, ra9m dyal l-etape w chre7 ila kaynin. */}
      <header className="auth-form-heading">
        {step && <p className="onboarding-step">{step}</p>}
        <h1 id="onboarding-title" ref={heading} tabIndex={-1}>{title}</h1>
        {intro && <p>{intro}</p>}
      </header>
      {/* Champs w contenu li l-page katdouz l had component. */}
      {children}
      {/* Bouton dyal validation ila kayna action. */}
      {action && (
        <footer className="onboarding-footer">
          <Button className="submit" type="submit">{action} <ArrowRight aria-hidden="true" /></Button>
        </footer>
      )}
    </Container>
  );
}
