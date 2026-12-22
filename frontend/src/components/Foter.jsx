import { Link } from "react-router-dom";

export default function Footer()
{
    return (
        <footer className="border-t border-border bg-background">
            <nav className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">

                <h3 className="text-2xl font-bold text-foreground">
                    L9aDar
                </h3>   

                <div className="flex flex-wrap gap-x-6 gap-y-2 text-muted">
                    <Link to="/privacy">
                        Privacy
                    </Link>
                    <Link to="/terms">
                        Terms
                    </Link>
                </div>
            </nav>
            <p className="mx-auto max-w-7xl px-6 pb-5 text-sm text-muted">
                © 2026 L9aDar. All rights reserved.
            </p>
        </footer>
    );
}
