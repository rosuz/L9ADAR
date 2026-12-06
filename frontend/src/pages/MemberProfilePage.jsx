import { House, MapPin, Search } from 'lucide-react';
import { Button } from '../components/Button.jsx';
import { OnboardingStep } from '../components/OnboardingStep.jsx';
import { ProfileAvatar } from '../components/ProfileAvatar.jsx';
import { onboardingPaths, profileEditPath, readDraft } from '../onboarding.js';
import '../styles/MemberProfilePage.css';

const roomTypes = { private: 'Private room', shared: 'Shared room', either: 'Either room type' };
const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const amountFormat = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });

export function MyProfilePage() {
  const { housing } = readDraft('choice');
  const name = readDraft('signup').firstName;
  const photo = readDraft('photo').url;
  const about = readDraft('profile');
  const place = housing ? readDraft(housing) : {};
  const living = readDraft('living');
  const hasPlace = housing === 'found';
  const LocationIcon = hasPlace ? House : Search;
  const location = [place.city, place.neighborhood].filter(Boolean).join(', ');
  const housingStatus = hasPlace ? 'Has an open spot' : 'Looking for a place';
  const amount = place.monthlyAmount && `${amountFormat.format(Number(place.monthlyAmount))} MAD / month per person`;
  const moveDate = place.flexible ? 'Flexible' : place.moveDate && dateFormat.format(new Date(place.moveDate));
  const housingDetails = [
    ['Room type', roomTypes[place.roomType]],
    [hasPlace ? 'Monthly rent' : 'Maximum budget', amount],
    [hasPlace ? 'Available from' : 'Move-in date', moveDate],
    ['Available places', hasPlace && place.places],
  ];
  const livingDetails = [
    ['Daily rhythm', living.rhythm],
    ['Quiet at home', living.quiet],
    ['Cleaning habits', living.cleaning],
    ['Guests', living.guests],
  ];

  return (
    <OnboardingStep title="My profile" backTo={onboardingPaths.roommates} backLabel="Back to results" className="member-profile">
      {/* Avatar, smiya, ville w bouton Edit profile. */}
      <header className="member-identity">
        <ProfileAvatar name={name} photo={photo} className="member-avatar" />
        <div className="member-identity-text">
          <div className="member-name">
            <h2>{name || 'Your profile'}</h2>
            {housing && <span className="member-tag">{housingStatus}</span>}
          </div>
          {about.dailyActivity && <p>{about.dailyActivity}</p>}
          {location && <p className="member-location"><MapPin aria-hidden="true" /> {location}</p>}
        </div>
        <Button className="member-button submit" href={profileEditPath(onboardingPaths.profile)}>Edit profile</Button>
      </header>

      {/* Infos dyal logement w liens bach tbedelhom. */}
      <section className="member-housing" aria-labelledby="member-housing-title">
        <div className="member-section-heading">
          <h2 id="member-housing-title"><LocationIcon aria-hidden="true" /> {housing ? (hasPlace ? 'Available place' : 'Housing search') : 'Housing'}</h2>
          <Button className="member-button" href={profileEditPath(onboardingPaths[housing] ?? onboardingPaths.status)}>{housing ? 'Edit housing' : 'Add housing'}</Button>
        </div>
        {housing ? (
          <dl className="member-housing-details">
            {housingDetails.filter(([, value]) => value).map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
          </dl>
        ) : <p>Add your housing situation and preferences.</p>}
        {housing && <a className="member-edit-link" href={profileEditPath(onboardingPaths.status)}>Change housing status</a>}
      </section>

      {/* Bio w langues li tsajlo f About you. */}
      <section className="member-about" aria-labelledby="member-about-title">
        <h2 id="member-about-title">About</h2>
        <p>{about.bio || 'Add a short bio to introduce yourself.'}</p>
        {Boolean(about.languages?.length) && (
          <ul className="member-languages" aria-label="Languages spoken">
            {about.languages.map((language) => <li className="member-tag member-tag-muted" key={language}>{language}</li>)}
          </ul>
        )}
      </section>

      {/* Preferences dyal l3ich w bouton bach tbedelhom. */}
      <section aria-labelledby="member-living-title">
        <div className="member-section-heading">
          <h2 id="member-living-title">Living preferences</h2>
          <Button className="member-button" href={profileEditPath(onboardingPaths.living)}>Edit preferences</Button>
        </div>
        {livingDetails.some(([, value]) => value) ? (
          <dl className="member-living">
            {livingDetails.filter(([, value]) => value).map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
          </dl>
        ) : <p className="member-muted">Add your habits around quiet time, cleaning and having guests.</p>}
      </section>

    </OnboardingStep>
  );
}

export function RoommateProfilePage() {
  // Message ila profil public mazal ma kaynach data dyalo.
  return <OnboardingStep title="Profile unavailable" backTo={onboardingPaths.roommates} backLabel="Back to results" />;
}
