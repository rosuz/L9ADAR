import { HandCoins, SlidersHorizontal, UsersRound } from 'lucide-react';

const signInIllustration = {
  src: '/images/room-illustration-green.png',
  width: 1752,
  height: 897,
};

const signUpIllustration = {
  src: '/images/l9adar-student-room.svg',
  width: 720,
  height: 585,
};

export function HousingIntro({ signup = false }) {
  const illustration = signup ? signUpIllustration : signInIllustration;
  const className = signup ? 'auth-visual housing-intro signup-visual' : 'auth-visual housing-intro';

  return (
    <section className={className}>
      {/* Tswira li katbdel bin Log in w Sign Up. */}
      <div className="auth-visual-frame">
        <img className="auth-visual-image" {...illustration} />
      </div>

      {/* Titre w chre7 dyal l-bloc. */}
      <header>
        <h2>Share your home with the right <em>roommates.</em></h2>
        <p>Already found a place? Find 1–2 reliable roommates based on your criteria.</p>
      </header>

      {/* Tlata dyal l-avantages b icones. */}
      <div className="benefits">
        <div>
          <span><UsersRound aria-hidden="true" /></span>
          <b>Find roommates</b>
        </div>
        <div>
          <span><SlidersHorizontal aria-hidden="true" /></span>
          <b>Filter by criteria</b>
        </div>
        <div>
          <span><HandCoins aria-hidden="true" /></span>
          <b>Share the rent</b>
        </div>
      </div>
    </section>
  );
}
