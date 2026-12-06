import { useParams } from 'react-router-dom';
import { OnboardingStep } from '../components/OnboardingStep.jsx';
import { ProfileAvatar } from '../components/ProfileAvatar.jsx';
import { demoRoommates, describeHousing } from '../demoRoommates.js';
import { livingQuestions, onboardingPaths } from '../onboarding.js';

export function RoommateProfilePage() {
  const { roommateId } = useParams();
  const roommate = demoRoommates.find(({ id }) => id === roommateId);
  const backTo = onboardingPaths.roommates;
  if (!roommate) return <OnboardingStep title="Profile unavailable" backTo={backTo} backLabel="Back to results" />;

  return (
    <OnboardingStep title={roommate.name} wide backTo={backTo} backLabel="Back to results">
      <div className="flex flex-wrap items-center gap-[clamp(.8rem,2.5vw,1.35rem)] pt-5">
        <ProfileAvatar name={roommate.name} className="size-[clamp(3.5rem,11vw,6rem)] rounded-[1rem] bg-[#dbece1] text-[clamp(1.2rem,4vw,2rem)] text-[#164737]" />
        <div>
          <p className="mt-[.4rem] leading-[1.45] text-[#5c6861]">{roommate.city} · {roommate.gender}</p>
          <p className="mt-[.4rem] leading-[1.45]">{roommate.summary}</p>
          <ul className="mt-[.65rem] flex list-none flex-wrap gap-[.4rem]" aria-label="Languages spoken">
            {roommate.languages.map((language) => <li className="rounded-2xl bg-[#e7f4eb] px-[.55rem] py-[.2rem] text-[.8rem] font-semibold text-[#164737]" key={language}>{language}</li>)}
          </ul>
        </div>
      </div>
      <section className="mt-[1.4rem]" aria-labelledby="roommate-living">
        <h2 className="text-[1.1rem] font-bold" id="roommate-living">Living preferences</h2>
        <dl className="mt-[.8rem] grid grid-cols-2 gap-3 max-[481px]:grid-cols-1">
          {livingQuestions.filter(({ name }) => roommate[name]).map(({ name, label }) => (
            <div key={name} className="rounded-[.8rem] border border-[#d4e4da] bg-[#f0f8f2] p-[.8rem]">
              <dt className="text-[.85rem] text-[#46574f]">{label}</dt>
              <dd className="mt-[.15rem] font-semibold">{roommate[name]}</dd>
            </div>
          ))}
        </dl>
      </section>
      {roommate.housing && (
        <section className="mt-[1.4rem] rounded-2xl border border-[#d4e4da] bg-[#e7f4eb] p-[clamp(.9rem,3vw,1.4rem)]" aria-labelledby="roommate-housing">
          <h2 className="text-[1.1rem] font-bold" id="roommate-housing">Has a place to share</h2>
          <p className="mt-[.4rem] leading-[1.45]">{describeHousing(roommate.housing)}</p>
        </section>
      )}
    </OnboardingStep>
  );
}
