import { NavLink, Link } from "react-router-dom";
import { Bell } from "lucide-react";
import Notification from "../features/notification/components/Notification";
import { useState } from "react";



export default function Nvbar()
{

    const [isOpen, setIsopen] = useState(false);
    console.log("isOpen:", isOpen);

    const navLink = ({ isActive }) =>
        `relative flex items-center min-h-17 px-3
        text-sm font-medium transition-colors
        ${isActive
            ? "text-forest border-b-4 border-forest"
            : "text-foreground border-b-4 border-transparent hover:text-forest"
        }`;

    return (
        <header className="border-b border-border bg-surface">

            <nav className="mx-auto flex max-w-7xl min-h-17
                            flex-wrap items-center gap-8 px-6">

                {/* Logo */}

                <Link to="/">
                    <img
                        className="block h-10 w-auto min-[901px]:h-12"
                        src="/images/L9aDar%20Housemate%20Logo.png"
                        alt="L9aDar home"
                    />
                </Link>


                {/* Navigation */}

                <div className="flex flex-wrap items-center gap-3">

                    <NavLink to="/" end className={navLink}>
                        Home
                    </NavLink>

                    <NavLink to="/rommates" className={navLink}>
                        Roommates
                    </NavLink>

                    <Link
                        to="/#how-it-works"
                        className="text-sm font-medium text-foreground
                                   px-3 hover:text-forest"
                    >
                        How it works
                    </Link>

                    <NavLink to="/message" className={navLink}>
                        Messages
                    </NavLink>

                </div>


                {/* Account Actions */}

                <div className="ml-auto flex items-center gap-5">

                    {/* Notifications */}

                    <div className="relative">

                        <button
                            type="button"
                            aria-label="Notifications"
                            aria-expanded={isOpen}
                            onClick={() => setIsopen(!isOpen)}
                            className="relative bg-accent/10
                                       text-forest rounded-xl p-3
                                       cursor-pointer hover:bg-accent/20
                                       transition-colors"
                        >
                            <Bell size={24}/>

                            <span className="absolute top-1 right-1
                                             size-2.5 rounded-full
                                             bg-forest">
                            </span>

                        </button>

                        {isOpen && <Notification/>}
                    </div>


                    {/* Separator */}

                    <div className="h-8 w-px bg-border"></div>


                    {/* My Profile */}

                    <button
                        type="button"
                        className="flex items-center gap-3
                                   font-medium cursor-pointer
                                   hover:text-forest"
                    >

                        <span className="size-10 rounded-full
                                         bg-forest text-white
                                         flex items-center justify-center
                                         font-semibold">
                            A
                        </span>

                        My profile

                    </button>


                    {/* Separator */}

                    <div className="h-8 w-px bg-border"></div>


                    {/* Log out */}

                    <button
                        type="button"
                        className="font-medium cursor-pointer
                                   hover:text-forest"
                    >
                        Log out
                    </button>

                </div>

            </nav>

        </header>
    );
}