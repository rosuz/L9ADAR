import { NavLink } from "react-router-dom";

export default function Footer()
{
    return (
        <footer className="border-t border-border bg-background">
            <nav className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">

                <h3 className="text-2xl font-bold text-foreground">
                    L9aDar
                </h3>   

                <div className="flex gap-6 text-muted">

                    <NavLink
                        to="/"
                        className={({ isActive }) =>
                            isActive
                                ? "font-bold text-accent border-b-2 border-accent"
                                : "text-muted"
                        }
                    >
                        Homes
                    </NavLink>

                    <NavLink
                        to="/roommates"
                        className={({ isActive }) =>
                            isActive
                                ? "font-bold text-accent border-b-2 border-accent"
                                : "text-muted"
                        }
                    >
                        Roommates
                    </NavLink>

                    <button>For Landlords</button>
                    <button>About</button>
                    <button>Privacy</button>
                    <button>Terms</button>

                </div>
            </nav>
        </footer>
    );
}
