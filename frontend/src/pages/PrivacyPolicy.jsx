import { useEffect } from "react";

export function PrivacyPolicy()
{
  useEffect(() =>
  {
    document.title = "Privacy Policy — L9aDar";
  }, []);

  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-8 sm:py-14">
      <header className="border-b border-line pb-6">
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-5xl">
          Privacy Policy
        </h1>
        <p className="mt-3 text-lg leading-relaxed text-foreground-secondary">
          What L9aDar uses to help you find and connect with roommates.
        </p>
      </header>

      <div className="space-y-6 pt-6 leading-relaxed text-foreground-secondary">
        <section>
          <h2 className="text-lg font-semibold text-foreground">What we collect</h2>
          <p className="mt-2">
            We use your name and email to manage your account. If you complete a profile, we also
            store the details you provide, such as your age, city, budget or rent, living preferences,
            and any photos you upload. We store friend requests, saved profiles, and messages so
            those features work across sessions.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-foreground">How your data is used</h2>
          <p className="mt-2">
            L9aDar uses profile and housing details to suggest roommates. Other signed-in members may
            see your roommate profile, including the details and housing photos you choose to add.
            Messages you send are shared with their recipients. The app stores a sign-in token in
            your browser to keep your session active and removes it when you log out.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-foreground">Your choices and rights</h2>
          <p className="mt-2">
            You can review and update your profile from My Profile. Share only information and photos
            you are comfortable showing to other members. For information about access, correction,
            and objection rights in Morocco, see the
            {" "}
            <a
              href="https://www.cndp.ma/vos-droits-en-matiere-de-protection-des-donnees-a-caractere-personnel/"
              className="font-medium text-primary underline underline-offset-2"
            >
              CNDP guide to your data rights
            </a>
            .
          </p>
        </section>
      </div>
    </article>
  );
}
