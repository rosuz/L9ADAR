import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import { useState } from 'react';
import { FormField } from './FormField.jsx';
import { onboardingPaths, readDraft, saveDraft } from '../onboarding.js';

export function SignInForm() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const PasswordIcon = showPassword ? EyeOff : Eye;

  function handleSubmit(event) {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get('email').trim().toLowerCase();
    const account = readDraft('demoAccount');
    saveDraft('session', { active: true, email, name: email === account.email ? account.name : undefined });
    navigate(onboardingPaths.roommates);
  }

  return (
    <form className="w-full min-w-0 pt-[clamp(2rem,8vh,5rem)] [grid-area:form] max-[901px]:pt-0" onSubmit={handleSubmit} aria-labelledby="signin-title">
      {/* Titre w chre7 dyal connexion. */}
      <header className="mb-7">
        <h1 id="signin-title" className="text-[clamp(2.15rem,3.5vw,3.25rem)] leading-[1.05] font-bold tracking-[-.05em]">Welcome to L9aDar</h1>
        <p className="mt-[.7rem] text-[1.1rem] text-[#657069]">Preview access to Roommates</p>
      </header>

      {/* Option Google li katban fo9 l-formulaire. */}
      <button
        type="button"
        className="min-h-14 w-full cursor-pointer rounded-[.8rem] font-semibold transition-[transform,background-color] duration-200 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#397158] border border-[#d4ded7] bg-white text-[#18211c] shadow-sm"
      >
        <span className="mr-3 text-xl font-bold text-blue-600" aria-hidden="true">G</span>
        Continue with Google
      </button>
      <p className="my-6 flex items-center gap-[1.2rem] before:h-px before:flex-1 before:bg-[#dce5de] before:content-[''] after:h-px after:flex-1 after:bg-[#dce5de] after:content-['']"><span className="font-semibold">or</span></p>

      {/* Champs email w password, m3a bouton bach yban password. */}
      <FormField icon={Mail} label="Email" name="email" type="email" autoComplete="email" />
      <FormField
        icon={LockKeyhole}
        label="Password"
        name="password"
        type={showPassword ? 'text' : 'password'}
        autoComplete="current-password"
        minLength={8}
      >
        <button
          className="grid shrink-0 place-items-center self-stretch bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#397158]"
          type="button"
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          aria-controls="password"
          onClick={() => setShowPassword((visible) => !visible)}
        >
          <PasswordIcon className="size-6 stroke-[1.8]" aria-hidden="true" />
        </button>
      </FormField>

      {/* Bouton Log in w lien bach t7ell Sign Up. */}
      <button
        type="submit"
        className="min-h-14 w-full cursor-pointer rounded-[.8rem] font-semibold transition-[transform,background-color] duration-200 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#397158] bg-[#2d604b] text-white hover:bg-[#244b3c]"
      >
        Log in
      </button>
      <p className="mt-5 text-center text-[#606b64]">Don't have an account? <Link className="font-bold text-[#2d604b] underline underline-offset-[.18rem] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#397158]" to="/signup">Create an account</Link></p>
    </form>
  );
}
