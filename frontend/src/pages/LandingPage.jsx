import { House, MessagesSquare, Search, SlidersHorizontal, UsersRound } from 'lucide-react';
import { Header } from '../components/Header.jsx';
import { HousingOption } from '../components/HousingOption.jsx';
import '../styles/LandingPage.css';

const housingOptions = [
  {
    choice: 'found',
    icon: House,
    title: 'I found a place',
    description: 'I’m looking for roommates to share it with.',
  },
  {
    choice: 'searching',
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
      {/* 1. Header */}
      <Header landing />
      <main className="landing-shell">
        <section className="landing-hero" aria-labelledby="landing-title">
          <div className="landing-intro">
            {/* 2. Titre */}
            <h1 id="landing-title">Find the right roommates.</h1>

            {/* 3. Paragraphe */}
            <p className="landing-description">
              Start with a home you already found or team up with compatible students in Rabat, Casablanca, and Marrakech.
            </p>

            <section className="landing-housing" id="roommates" aria-labelledby="housing-title">
              {/* 4. So2al dyal logement */}
              <h2 id="housing-title">Do you already have a place?</h2>

              {/* 5. Jouj cartes */}
              <div className="housing-options">
                {housingOptions.map(({ choice, ...option }) => (
                  <HousingOption key={choice} href={`/signup?housing=${choice}`} action="Get started" {...option} />
                ))}
              </div>

              {/* 6. Lien Log in */}
              <p className="landing-login">Already have an account? <a href="/login">Log in</a></p>
            </section>
          </div>

          {/* 7. Blassa dyal tswira */}
          <img
            className="landing-photo"
            width="1448"
            height="1086"
          />
        </section>

        {/* 8. How it works */}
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
