# L9aDar - Nfahmo LandingPage.jsx bloc b bloc

7ell [LandingPage.jsx](src/pages/LandingPage.jsx) 7da had README. L-blocs kayjiw b nafs tartib dyal l-file. Ta7t kol bloc kayn chno kaydir w chno katban natijto f browser. L-exemples dyal taghyir t9der tjrebhom b rask.

## 0. Kifach l-browser kaywsel l-Landing?

[main.jsx](src/main.jsx) kaymonti `<App />` f `#root`. F [App.jsx](src/App.jsx), l-jouj stour li kayhmouna homa hadou.

~~~jsx
const pathname = new URL(location).pathname.replace(/\/$/, '');
~~~

~~~jsx
if (pathname === '') return <LandingPage />;
~~~

- Mlli kat7ell `http://localhost:5173/`, `new URL(location).pathname` kat3ti `/`.
- `replace(/\/$/, '')` kat7yed slash li f lekher. M3a `/` katb9a string khawya, `''`.
- Donc `App` kayrje3 `<LandingPage />`. `LandingPage` hiya fonction React li katrje3 chno yban f dik l-page.

## 1. Imports

~~~jsx
import { House, MessagesSquare, Search, SlidersHorizontal, UsersRound } from 'lucide-react';
import { Header } from '../components/Header.jsx';
import { HousingOption } from '../components/HousingOption.jsx';
import '../styles/LandingPage.css';
~~~

| Satr | Chno kaydir |
| --- | --- |
| 1 | Kayjib 5 icones mn `lucide-react`. `House` w `Search` kaytsta3mlo f l-cartes, w l-3 icones lokhrin f **How it works**. |
| 2 | Kayjib `Header`, li fih logo w navigation. |
| 3 | Kayjib `HousingOption`, li kayrsem carte wa7da dyal logement. |
| 4 | Kaycharger CSS dyal Landing. `className="landing-hero"` f JSX kaytla9a m3a `.landing-hero` f CSS. |

`../` katrje3 dossier wa7ed lfo9. Mn `src/pages/`, `../components/Header.jsx` katwsel l `src/components/Header.jsx`. [Header.jsx](src/components/Header.jsx) · [HousingOption.jsx](src/components/HousingOption.jsx) · [LandingPage.css](src/styles/LandingPage.css)

## 2. Data dyal jouj cartes

~~~jsx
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
~~~

- **Stour 6 w 19** kay7ddo l-bidaya w nihaya dyal array. Array hiya lista, w hna fiha jouj objects.
- **Stour 7-12** homa data dyal carte **I found a place**. **Stour 13-18** homa data dyal **I'm still looking for a place**.
- **`choice`** kay7dd l-massar li ghadi ydouz f l-URL. L-9iyam li kayfhem l-code homa `found` w `searching`.
- **`icon`** katakhod component b7al `House`. Ghir kan3tiw component f data, w mn be3d `HousingOption` kayrsemo b `<Icon />`.
- **`title`** w **`description`** homa strings li kaybanou f l-carte.

**Exemple.** Ila bddlti ghir `title: 'I found a place'` b `title: 'I already have a place'`, l-texte f l-carte ghadi ytbedel. `choice: 'found'` kayb9a kif ma howa, donc l-lien ghadi yb9a `/signup?housing=found`.

## 3. Data dyal How it works

~~~jsx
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
~~~

Hna kayna array khra fiha 3 objects. Kol object fih `icon`, `title` w `description`, wa7ed l-kol mar7ala. Stour 22-26 homa l-mar7ala l-oula, 27-31 tanya, w 32-36 talta. Had l-objects kay7efdo l-kteba. L-HTML li ghadi ybeyenhom kaytssayeb b `.map()` f bloc 8.

**Exemple.** Ila bghiti tbeddel ghir l-chre7 dyal l-mar7ala tanya, bddl `description` f l-object li fih `icon: MessagesSquare`.

## 4. Bidayat l-page, Header w titre

~~~jsx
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
~~~

| Satr | Chno kaydir |
| --- | --- |
| 39 | `export` kaykhlli `App.jsx` y9der yimporti `LandingPage`. |
| 40-41 | `return` kayrje3 JSX. L-`div` `.landing-page` kayjme3 kolchi f wrapper wa7ed. |
| 42 | `<Header landing />` b7al `<Header landing={true} />`. L-prop `landing` katkhlli Header ybeyen navigation dyal Landing. |
| 43 | `<main>` howa l-content principal. `.landing-shell` kat7dd l-3erd w katcentrer l-content. |
| 44 | `<section>` katjme3 bloc dyal l-hero. `aria-labelledby="landing-title"` kat3ti l-section smiya mn l-`h1` li 3ndo dak l-`id`. |
| 45 | `.landing-intro` katjme3 titre, paragraphe w cartes f nafs bloc. |
| 46 | `<h1>` howa titre principal li kayban f page. |
| 47-49 | `<p>` fih texte li kayban t7t l-titre. `.landing-description` hya classe dyalo f CSS. |

F Header, **Roommates** kaymchi l `#roommates` w **How it works** kaymchi l `#how-it-works`. Jouj liens kayhbto l-sections f nafs page. **Log in** kay7ell `/login` w **Create account** kay7ell `/signup`. [Header.jsx](src/components/Header.jsx)

**Exemple dyal l-msa7a.** F [LandingPage.css](src/styles/LandingPage.css), `margin: 1.5rem 0 1.5rem` kat3ni `fo9 / limen w lisser / t7t`. Bddl l-9ima l-oula l `2rem` bach tzid l-msa7a bin titre w paragraphe.

~~~css
.landing-description {
  margin: 2rem 0 1.5rem;
}
~~~

Hadi ghir l-propriete li bghina nbeddlo. Khlli l-proprietes lokhrin f nafs CSS rule.

## 5. Kifach data katwlli carte f browser

~~~jsx
            <section className="landing-housing" id="roommates" aria-labelledby="housing-title">
              <h2 id="housing-title">Do you already have a place?</h2>
              <div className="housing-options">
                {housingOptions.map(({ choice, ...option }) => (
                  <HousingOption key={choice} href={`/signup?housing=${choice}`} action="Get started" {...option} />
                ))}
              </div>
              <p className="landing-login">Already have an account? <a href="/login">Log in</a></p>
            </section>
          </div>
~~~

| Satr | Chno kaydir |
| --- | --- |
| 51 | Kaybda bloc dyal logement. `id="roommates"` howa l-target dyal lien **Roommates** f Header. `aria-labelledby` kayrbet l-section b titre li f satr 52. |
| 52-53 | `<h2>` kaybeyen so2al dyal logement. `.housing-options` katjme3 l-cartes f grid. |
| 54 | `housingOptions.map(...)` katdour 3la jouj elements. `{ choice, ...option }` katkhrej `choice` f variable bo7dha w katjme3 `icon`, `title` w `description` f `option`. |
| 55 | `<HousingOption />` kaytsayeb marra l-kol element. `key={choice}` React kaysta3melha bach yferreq bin l-cartes. `{...option}` katdouz `icon`, `title` w `description` k props. `action` hiya l-kteba **Get started**. |
| 56-57 | `))}` katsali callback dyal `map` w expression JSX. `</div>` katsed grid. |
| 58-60 | Kaybeyen lien **Log in** t7t l-cartes. Mn be3d katsali section dyal logement w `.landing-intro`. |

**Exemple.** F doura l-oula dyal `map`, `choice` hiya `found`. L-expression dyal `href` katrje3 `/signup?housing=found`. F doura tanya, katrje3 `/signup?housing=searching`. Li ghadi yban f browser howa jouj cartes, w l-carte kamla clickable. F CSS, `.housing-options` katdir jouj colonnes f largeur kbira w colonne wa7da mlli l-viewport kaywsel l `520px` wla 9ell. [HousingOption.css](src/styles/HousingOption.css)

**3lach l-carte kamla clickable?** F [HousingOption.jsx](src/components/HousingOption.jsx), l-component kay7et icone, titre, description w action dakhel `<Button>`, w kaydouz lih `href` m3a `{...props}`. F [Button.jsx](src/components/Button.jsx), ila kayn `href` kayrje3 `<a>`. Hna l-icone w texte kamlin kaywlliw dakhel nafs l-lien.

L-ikhtiyar kaydouz f l-URL. [SignUpForm.jsx](src/components/SignUpForm.jsx) kay9rah b `signupChoice()` w kay7fdo f `sessionStorage` mlli formulaire kaytdouz. [onboarding.js](src/onboarding.js)

## 6. Blassa dyal tswira

~~~jsx
          <img
            className="landing-photo"
            width="1448"
            height="1086"
          />
        </section>
~~~

- `className="landing-photo"` katrbet tswira b CSS. `width` w `height` kay3tiw dimensions l-oulya.
- Daba `<img>` ma 3ndhach `src`. CSS katkhbbiha b `display: none` w katbeyen ghir img li 3ndha `src` m3emmer.
- `</section>` f satr 67 katsed `.landing-hero`. How it works kayji mn be3dha.

**Exemple.** Ila 7ttiti fichier f `frontend/public/images/home.jpg`, t9der tzid `src="/images/home.jpg"` w `alt="A shared living room"` f `<img>`. L-path kaybda mn `/images/`, 7it Vite kayservi dakchi li f `public` mn root. [LandingPage.css](src/styles/LandingPage.css)

## 7. Bidayat How it works

~~~jsx
        <section className="landing-how" id="how-it-works" aria-labelledby="how-title">
          <p className="landing-section-label">How it works</p>
          <h2 id="how-title">From housing plan to confirmed group</h2>
          <ol className="landing-steps" role="list">
~~~

- `id="how-it-works"` howa fin kaywsel lien dyal Header.
- `<p>` kaybeyen label **How it works**. `<h2>` kaybeyen **From housing plan to confirmed group** w kay3ti smiya l-section b `aria-labelledby`.
- `<ol>` hiya liste ordonnee. Dakhelha kaynin 3 dyal `<li>`, wa7ed l-kol step.

## 8. Kifach kol mar7ala katban

~~~jsx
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
~~~

| Satr | Chno kaydir |
| --- | --- |
| 73 | `map` kaydour 3la `housingSteps`. `icon: StepIcon` kat3ti l-icone smiya n9dro nsta3mloha f JSX. `index` hiya position f array w katbda mn `0`. |
| 74 | Kaytsayeb `<li>` l-kol mar7ala. `key={title}` kay3ti React cle bach yferreq bin les items. |
| 75-78 | L-marker fih n-nomra w l-icone. `aria-hidden="true"` kaykhlli screen reader y9ra titre w description dyal mar7ala. |
| 76 | `index + 1` katbdel `0` l `1`. `String(1)` kat3ti `'1'`. `padStart(2, '0')` katzid zero mn lisser bach twlli `'01'`. |
| 79-80 | `<h3>` kaybeyen titre dyal mar7ala w `<p>` kaybeyen description. |
| 81-88 | Kaytseddo `<li>`, `map`, l-lista, section, `main` w wrapper dyal page. `);` katsali `return` w `}` katsali fonction. |

**Exemple.** F mar7ala tanya, `index` hiya `1`, donc n-nomra li katban hiya `02`. Ila bddlti `padStart(2, '0')` b `padStart(3, '0')`, ghadi ybano `001`, `002` w `003`.

## Jreb b rask

1. Bddl titre f `<h1>` w save. T2ekked belli texte jdid ban f browser.
2. Bddl description dyal carte l-oula f `housingOptions` w klik 3liha. Chouf wach l-URL mazal fiha `housing=found`.
3. Rje3 l-Landing w klik **How it works** f Header. Chouf wach browser hbet l-section s7i7a.
