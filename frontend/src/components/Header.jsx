import { House } from 'lucide-react';
import { Button } from './Button.jsx';
import { ProfileAvatar } from './ProfileAvatar.jsx';
import { onboardingPaths } from '../onboarding.js';

export function Header({ landing = false, member }) {
  return (
    <header className={landing ? 'landing-header' : undefined}>
      <nav className={landing ? 'topbar landing-shell' : 'topbar'} aria-label="Main navigation">
        {/* Logo li kayrje3 l Landing. */}
        <a className="brand" href="/" aria-label="L9aDar home">
          <House aria-hidden="true" />
          <b>L9aDar</b>
        </a>
        {/* Avatar w lien My profile ila member kayn. */}
        {member && (
          <a className="header-profile" href={onboardingPaths.myProfile}>
            <ProfileAvatar name={member.name} photo={member.photo} /> My profile
          </a>
        )}
        {landing && (
          <>
            {/* Liens dyal navigation f Landing. */}
            <div className="landing-nav">
              <a href="/" aria-current="page">Home</a>
              <a href="#roommates">Roommates</a>
              <a href="#how-it-works">How it works</a>
            </div>
            {/* Log in w Create account. */}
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
