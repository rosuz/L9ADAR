import { House } from 'lucide-react';
import { Button } from './Button.jsx';

export function Header({ landing = false }) {
  return (
    <header className={landing ? 'landing-header' : undefined}>
      <nav className={landing ? 'topbar landing-shell' : 'topbar'} aria-label="Main navigation">
        <a className="brand" href="/" aria-label="L9aDar home">
          <House aria-hidden="true" />
          <b>L9aDar</b>
        </a>
        {landing && (
          <>
            <div className="landing-nav">
              <a href="/" aria-current="page">Home</a>
              <a href="#roommates">Roommates</a>
              <a href="#how-it-works">How it works</a>
            </div>
            <div className="landing-account">
              <a href="/login">Log in</a>
              <Button href="/signup" className="landing-create">Create account</Button>
            </div>
          </>
        )}
      </nav>
    </header>
  );
}
