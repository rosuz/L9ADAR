import { useEffect } from "react";
import { Link } from "react-router-dom";

export function TermsOfService()
{
  useEffect(() =>
  {
    document.title = "Terms of Service — L9aDar";
  }, []);

  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-8 sm:py-14">
      <header className="border-b border-line pb-6">
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-5xl">
          Terms of Service
        </h1>
        <p className="mt-3 text-lg leading-relaxed text-foreground-secondary">
          What to expect when using L9aDar to find roommates or share a place.
        </p>
      </header>

      <div className="space-y-6 pt-6 leading-relaxed text-foreground-secondary">
        <section>
          <h2 className="text-lg font-semibold text-foreground">Your account</h2>
          <p className="mt-2">
            Keep your account and housing details accurate. Keep your password private and only
            upload photos or other content you have permission to share.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-foreground">Respect other members</h2>
          <p className="mt-2">
            Treat other members respectfully. Harassment, discrimination, scams, impersonation, and
            sharing another person's private information without permission are prohibited.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-foreground">Housing decisions</h2>
          <p className="mt-2">
            L9aDar helps members connect. Verify housing details, costs, and agreements directly with
            the people involved before committing. Recommendations do not guarantee availability or
            compatibility.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-foreground">Privacy</h2>
          <p className="mt-2">
            Read our
            {" "}
            <Link
              to="/privacy"
              className="font-medium text-primary underline underline-offset-2"
            >
              Privacy Policy
            </Link>
            {" "}
            to understand how L9aDar uses your information.
          </p>
        </section>
      </div>
    </article>
  );
}
