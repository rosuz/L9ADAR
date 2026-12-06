import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Moon, Pencil, Sparkles, UsersRound, Volume2 } from 'lucide-react';
import { Button } from '../components/Button.jsx';
import { FormField } from '../components/FormField.jsx';
import { ProfileAvatar } from '../components/ProfileAvatar.jsx';
import { genderOptions, useProfileEdit, livingQuestions, onboardingPaths, profileLanguages, readDraft, saveDraft } from '../onboarding.js';

const demoProfile = {
  photo: null,
  bio: 'I enjoy cooking and usually keep evenings quiet.',
  dailyActivity: 'I work in design.',
  languages: ['Darija', 'French'],
  sharesPlace: false,
  city: 'Rabat',
  neighborhood: 'Agdal',
  rent: '2000',
  description: 'Looking for one roommate from January.',
  housingPhoto: null,
};

const button = 'inline-flex min-h-11 cursor-pointer items-center justify-center gap-[.4rem] rounded-[.65rem] border px-[.85rem] py-[.45rem] font-semibold hover:border-[#397158] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#397158]';
const secondaryButton = `${button} border-[#b9cbbd] bg-white text-[#164737]`;
const primaryButton = `${button} border-[#2d604b] bg-[#2d604b] text-white hover:bg-[#244b3c]`;
const panel = 'min-w-0 rounded-2xl border border-[#d4ded7] bg-white';
const sectionTitle = 'text-[clamp(1.125rem,2vw,1.55rem)] leading-[1.2] font-bold tracking-[-.025em]';

const preferenceIcons = { rhythm: Moon, quiet: Volume2, cleaning: Sparkles, guests: UsersRound };

function usePhotoUrl(file) {
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return preview && preview.file === file ? preview.url : '';
}

export function MyProfile({ member }) {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const editingFromLink = useProfileEdit();
  const editingHousingFromLink = editingFromLink && hash === '#housing-title';
  const genderDraftKey = `profile-gender:${member.email || member.name}`;
  const [saved, setSaved] = useState(() => ({ ...demoProfile, ...readDraft('living'), ...readDraft(genderDraftKey) }));
  const [draft, setDraft] = useState(() => editingHousingFromLink ? { ...saved, sharesPlace: true } : saved);
  const [editingLocally, setEditingLocally] = useState(false);
  const editing = editingFromLink || editingLocally;
  const [showSaved, setShowSaved] = useState(false);
  const heading = useRef(null);
  const photoInput = useRef(null);
  const housingSection = useRef(null);
  const { name } = member;
  const profile = editing ? draft : saved;
  const profilePhoto = usePhotoUrl(profile.photo);
  const housingPhoto = usePhotoUrl(profile.sharesPlace ? profile.housingPhoto : null);
  const place = [profile.city.trim(), profile.neighborhood.trim()].filter(Boolean).join(', ');

  useEffect(() => { document.title = 'My profile — L9aDar'; }, []);
  useEffect(() => {
    if (editing && editingHousingFromLink) {
      housingSection.current?.querySelector('#city')?.focus();
    } else {
      heading.current?.focus({ preventScroll: true });
    }
  }, [editing, editingHousingFromLink]);

  function update(name, value) {
    setDraft((current) => ({ ...current, [name]: value }));
    setShowSaved(false);
  }

  function field(name) {
    return {
      name,
      value: draft[name] ?? '',
      required: false,
      showLabel: true,
      compact: true,
      onChange: (event) => update(name, event.target.value),
    };
  }

  function choosePhoto(event) {
    const input = event.currentTarget;
    if (input.files[0]) update(input.name, input.files[0]);
    input.value = '';
  }

  function stopEditing() {
    setEditingLocally(false);
    if (editingFromLink) navigate(onboardingPaths.myProfile, { replace: true });
  }

  function save(event) {
    event.preventDefault();
    if (!editing) return;
    setSaved(draft);
    saveDraft(genderDraftKey, { gender: draft.gender ?? '' });
    setShowSaved(true);
    stopEditing();
  }

  function cancel() {
    setDraft(saved);
    setShowSaved(false);
    stopEditing();
  }

  function edit() {
    setDraft(saved);
    setShowSaved(false);
    setEditingLocally(true);
  }

  function editHousing() {
    setDraft({ ...saved, sharesPlace: true });
    setShowSaved(false);
    setEditingLocally(true);
    requestAnimationFrame(() => housingSection.current?.querySelector('#city')?.focus());
  }

  return (
    <form className="w-full wrap-anywhere" onSubmit={save} aria-labelledby="my-profile-title">
      <header className="mb-[clamp(1.25rem,3vw,1.75rem)] flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-[.65rem]">
        <h1 id="my-profile-title" className="text-[clamp(1.625rem,3.2vw,2.5rem)] leading-[1.12] font-bold tracking-[-.04em] focus:outline-none" ref={heading} tabIndex={-1}>My profile</h1>
        {!editing && (
          <Button className={primaryButton} onClick={edit}>
            <Pencil className="size-4.5 shrink-0 stroke-[1.8]" aria-hidden="true" /> Edit profile
          </Button>
        )}
      </header>

      <p className="text-[.875rem] text-[#2d604b] not-empty:mb-3" role="status">{showSaved ? 'Changes saved' : ''}</p>

      <div className="grid grid-cols-[minmax(0,.65fr)_minmax(0,1fr)] items-start gap-[clamp(1rem,2vw,1.5rem)] max-[801px]:grid-cols-1">
        {/* Identite, bio w langues */}
        <section className={`${panel} overflow-hidden`} aria-labelledby="profile-name">
          <div className="h-[clamp(6.5rem,15vw,13rem)] bg-[#eef3e8]" aria-hidden="true" />
          <div className="relative px-[clamp(.9rem,2.5vw,1.75rem)] pb-[clamp(1.1rem,2.5vw,1.75rem)]">
            <div className="mb-3 flex min-h-12 items-end justify-between gap-[.6rem]">
              <ProfileAvatar
                className="-mt-8 size-[clamp(4rem,9vw,6rem)] border-[.2rem] border-white bg-[#164737] text-[1.5rem] text-white"
                name={name}
                photo={profilePhoto}
                alt="Profile photo"
                onPhotoError={editing ? () => update('photo', null) : undefined}
              />
              {editing && (
                <>
                  <input ref={photoInput} name="photo" type="file" accept="image/*" onChange={choosePhoto} hidden />
                  <Button className={secondaryButton} onClick={() => photoInput.current.click()}>Change photo</Button>
                </>
              )}
            </div>
            <h2 id="profile-name" className={sectionTitle}>{name}</h2>
            {editing ? (
              <div className="mt-[.55rem]"><FormField {...field('dailyActivity')} label="Daily activity" /></div>
            ) : (
              profile.dailyActivity.trim() && <p className="mt-[.4rem] leading-[1.45] text-[#5c6861]">{profile.dailyActivity}</p>
            )}
            {editing ? (
              <div className="mt-[.55rem]">
                <FormField {...field('gender')} as="select" label="Gender (optional)">
                  <option value="">Prefer not to say</option>
                  {genderOptions.map((gender) => <option key={gender}>{gender}</option>)}
                </FormField>
              </div>
            ) : profile.gender && <p className="mt-[.4rem] leading-[1.45] text-[#5c6861]">{profile.gender}</p>}

            <div className="mt-5 border-t border-[#d4e4da] pt-4">
              <h3 className="text-[1.1rem] leading-tight font-bold">About me</h3>
              {editing ? (
                <div className="mt-3"><FormField {...field('bio')} label="Short bio" as="textarea" rows={3} /></div>
              ) : (
                <p className={`mt-[.4rem] leading-[1.45] whitespace-pre-wrap ${profile.bio.trim() ? '' : 'text-[#5c6861]'}`}>
                  {profile.bio.trim() ? profile.bio : 'No bio added'}
                </p>
              )}
            </div>

            <div className="mt-3">
              {editing ? (
                <fieldset className="min-w-0">
                  <legend className="mb-2 text-[.875rem] leading-tight font-semibold">Languages</legend>
                  <div className="grid min-h-12 grid-cols-3 content-center gap-x-[.85rem] max-[601px]:flex max-[601px]:flex-wrap">
                    {profileLanguages.map((language) => (
                      <label key={language} className="inline-flex min-h-6 cursor-pointer items-center gap-[.4rem] text-[.875rem] max-[601px]:min-h-11">
                        <input className="size-4 shrink-0 accent-[#2d604b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#397158]" type="checkbox" checked={draft.languages.includes(language)} onChange={(event) => {
                          const selected = event.target.checked
                            ? [...draft.languages, language]
                            : draft.languages.filter((item) => item !== language);
                          update('languages', selected);
                        }} />
                        {language}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ) : (
                <>
                  <h3 className="text-[1.1rem] leading-tight font-bold">Languages</h3>
                  {profile.languages.length > 0 ? (
                    <ul className="mt-[.65rem] flex list-none flex-wrap gap-[.4rem]" aria-label="Languages">
                      {profile.languages.map((language) => <li className="rounded-2xl bg-[#e7f4eb] px-[.55rem] py-[.2rem] text-[.8rem] font-semibold text-[#164737]" key={language}>{language}</li>)}
                    </ul>
                  ) : <p className="mt-[.4rem] leading-[1.45] text-[#5c6861]">No languages added</p>}
                </>
              )}
            </div>
          </div>
        </section>

        <div className="grid min-w-0 gap-[clamp(1rem,2vw,1.5rem)]">
          {/* Preferences dyal l3ich */}
          <section className={`${panel} p-[clamp(.9rem,2.5vw,1.75rem)]`} aria-labelledby="preferences-title">
            <h2 id="preferences-title" className={sectionTitle}>Living preferences</h2>
            <dl className="mt-[.7rem]">
              {livingQuestions.map(({ name: key, label, options }) => {
                const Icon = preferenceIcons[key];
                return (
                  <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] items-center gap-[.85rem] border-[#d4e4da] py-[.65rem] not-first:border-t max-[441px]:has-[select]:grid-cols-1 max-[441px]:has-[select]:gap-[.45rem]" key={key}>
                    <dt className="flex items-center gap-[clamp(.55rem,1.5vw,1rem)]"><span className="grid size-[clamp(2.15rem,5vw,2.85rem)] shrink-0 place-items-center rounded-[.65rem] bg-[#e7f4eb] text-[#164737]"><Icon className="size-[1.3rem] stroke-[1.8]" aria-hidden="true" /></span>{label}</dt>
                    <dd className="min-w-0">
                      {editing ? (
                        <FormField {...field(key)} as="select" label={label} showLabel={false}>
                          <option value="">No preference</option>
                          {options.map((option) => <option key={option}>{option}</option>)}
                        </FormField>
                      ) : <span className={profile[key] ? 'font-semibold' : 'text-[#5c6861]'}>{profile[key] || 'Not set'}</span>}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>

          {/* Logement f nafs l-page */}
          <section className={`${panel} p-[clamp(.9rem,2.5vw,1.75rem)]`} aria-labelledby="housing-title" ref={housingSection}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="housing-title" className={sectionTitle}>Housing</h2>
                {!editing && <p className="mt-[.4rem] leading-[1.45] text-[#5c6861]">{profile.sharesPlace ? 'Has a place to share' : 'No place shared'}</p>}
              </div>
              {editing ? (
                <label className="flex min-h-11 w-fit cursor-pointer items-center gap-[.45rem] text-[.875rem] font-medium">
                  <input className="size-4 shrink-0 accent-[#2d604b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#397158]" type="checkbox" checked={draft.sharesPlace} onChange={(event) => update('sharesPlace', event.target.checked)} />
                  I have a place to share
                </label>
              ) : (
                <Button className="inline-flex min-h-11 cursor-pointer items-center gap-[.45rem] font-semibold text-[#164737] underline underline-offset-[.18em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#397158]" onClick={editHousing}>
                  {profile.sharesPlace ? 'Edit housing details' : 'Add housing details'} <ArrowRight className="size-4.5 shrink-0 stroke-[1.8]" aria-hidden="true" />
                </Button>
              )}
            </div>
            {profile.sharesPlace && (
              <div className="mt-3">
                {editing ? (
                  <div className="grid gap-4">
                    <div className="grid grid-cols-2 gap-4 max-[601px]:grid-cols-1">
                      <FormField {...field('city')} label="City" />
                      <FormField {...field('neighborhood')} label="Neighborhood" />
                    </div>
                    <FormField {...field('rent')} label="Monthly rent per person" aria-label="Monthly rent per person (MAD)" type="number" min="0" step="0.01">
                      <span className="shrink-0 text-[.875rem] whitespace-nowrap text-[#46574f]" aria-hidden="true">MAD</span>
                    </FormField>
                    <FormField {...field('description')} label="Short description" as="textarea" rows={2} />
                    <FormField compact name="housingPhoto" type="file" label="Housing photo (optional)" accept="image/*" onChange={choosePhoto} required={false} showLabel />
                  </div>
                ) : (
                  <>
                    {place && <p className="mt-[.4rem] leading-[1.45]">{place}</p>}
                    {profile.rent && <p className="mt-[.4rem] leading-[1.45]">{Number(profile.rent).toLocaleString('en')} MAD per person/month</p>}
                    {profile.description.trim() && <p className="mt-[.4rem] leading-[1.45]">{profile.description}</p>}
                  </>
                )}
                {housingPhoto && (
                  <img className="mt-3 block max-h-64 w-[min(100%,20rem)] rounded-[.65rem] object-contain" src={housingPhoto} alt="Housing photo" onError={editing ? () => update('housingPhoto', null) : undefined} />
                )}
                {editing && draft.housingPhoto && (
                  <Button className={`${secondaryButton} mt-3`} onClick={() => update('housingPhoto', null)}>Remove housing photo</Button>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      {editing && (
        <footer id="profile-actions" className="sticky bottom-0 z-1 mt-7 flex flex-wrap items-center justify-between gap-2 border-t border-[#dce5de] bg-[#f8faf6] py-3">
          <div className="ml-auto flex flex-wrap gap-2">
            <Button className={secondaryButton} onClick={cancel}>Cancel</Button>
            <Button className={primaryButton} type="submit">Save changes</Button>
          </div>
        </footer>
      )}
    </form>
  );
}
