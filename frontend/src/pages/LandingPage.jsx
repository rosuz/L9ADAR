import { House, MessagesSquare, Search, SlidersHorizontal, UsersRound } from 'lucide-react';
import { Button } from '../components/Button.jsx';
import { Header } from '../components/Header.jsx';
import './LandingPage.css';

const housingOptions = [
  {
    icon: House,
    title: 'I found a place',
    description: 'I’m looking for roommates to share it with.',
  },
  {
    icon: Search,
    title: 'I’m still looking for a place',
    description: 'Find someone to look with, or meet a roommate who has an open spot.',
  },
];

const housingSteps = [
  {
    icon: SlidersHorizontal,
    title: 'Set your plan & living preferences',
    description: 'Outline your city, budget, move-in timeline, and sleep schedule so everyone starts on the same page.',
  },
  {
    icon: MessagesSquare,
    title: 'Match & message compatible students',
    description: 'Connect directly with students who match your budget, study rhythms, and expectations for shared spaces.',
  },
  {
    icon: UsersRound,
    title: 'Share homes & confirm your group',
    description: 'Send an invitation to join your plan, review apartments together, and confirm your roommate group.',
  },
];

export function LandingPage() {
  return (
    <div className="landing-page">
      <Header landing />
      <main className="landing-shell">
        <section className="landing-hero" aria-labelledby="landing-title">
          <div className="landing-intro">
            <h1 id="landing-title">Find the right roommates.</h1>
            <p className="landing-description">
              Start with a home you already found or team up with compatible students in Rabat, Casablanca, and Marrakech.
            </p>

            <section className="landing-housing" id="roommates" aria-labelledby="housing-title">
              <h2 id="housing-title">Do you already have a place?</h2>
              <div className="landing-options">
                {housingOptions.map(({ icon: OptionIcon, title, description }) => (
                  <Button key={title} href="/signup" className="housing-option">
                    <span className="housing-option-icon"><OptionIcon aria-hidden="true" /></span>
                    <h3>{title}</h3>
                    <p>{description}</p>
                    <span className="housing-option-action">Get started</span>
                  </Button>
                ))}
              </div>
              <p className="landing-login">Already have an account? <a href="/login">Log in</a></p>
            </section>
          </div>

          <img
            className="landing-photo"
            src=""
            alt=""
            width="1448"
            height="1086"
          />
        </section>

        <section className="landing-how" id="how-it-works" aria-labelledby="how-title">
          <p className="landing-section-label">How it works</p>
          <h2 id="how-title">From housing plan to confirmed group</h2>
          <ol className="landing-steps" role="list">
            {housingSteps.map(({ icon: StepIcon, title, description }, index) => (
              <li key={title}>
                <div className="landing-step-marker" aria-hidden="true">
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <StepIcon />
                </div>
                <h3>{title}</h3>
                <p>{description}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </div>
  );
}
