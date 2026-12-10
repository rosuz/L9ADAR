import Cards from "../features/rommates/components/Card";
import { students } from "../features/rommates/Mockdata";
import Filter from "../features/rommates/components/Filters";
import { useState } from "react";

import { Users, Target, Heart } from "lucide-react";


export default function Roommates()
{
    const [Filtervalue, setMaxbudget] = useState({
        city: "",
        budget: "",
        matchscore: "0"
    });

    function hanleSearch(value)
    {
        setMaxbudget(value);
    }


    const [activeTab, setaActivetab] = useState("matches");


    const search = Filtervalue.city.trim().toLowerCase();

    const felterOptions = students.filter((Roomate) => {

        const city = (Roomate.city || "").trim().toLowerCase();
        const university = (Roomate.university || "").trim().toLowerCase();

        const cityserch =
            search === "" ||
            city === search ||
            university === search;

        const budgetsearch =
            Filtervalue.budget === "" ||
            Roomate.budget <= Number(Filtervalue.budget);

        const scoreSearch =
            Roomate.matchscore >= Number(Filtervalue.matchscore) ||
            Filtervalue.matchscore === "";

        return (cityserch && budgetsearch && scoreSearch);
    });
    return (
        <section className="mx-auto w-full max-w-[1600px] px-6 lg:px-16 py-10">


            <div className="mb-8">

                <h1 className="text-4xl font-bold text-foreground">
                    Find your roommates
                </h1>

                <p className="mt-2 text-lg text-muted">
                    Compare living habits, see where you align,
                    and chat before you meet.
                </p>
            </div>

            {/* Roommate filter */}

            <Filter onSearch={hanleSearch}/>

            <div className="mt-8 flex gap-4">
               <button type="button"
                         onClick={() => setaActivetab("discover")}
                        className={`flex items-center gap-2 border border-border
                                 rounded-xl px-5 py-3 font-medium cursor-pointer
                            ${activeTab === "discover"
                            ? "bg-forest text-white"
                            : "bg-surface text-foreground"}`}
                       >
                            <Users size={20}/>
                            Discover (24)
               </button>

                <button type="button"
                        onClick={() => setaActivetab("matches")}
                        className={`flex items-center gap-2 border border-border rounded-xl px-5 py-3 font-medium cursor-pointer
                                    ${activeTab === "matches"
                                    ? "bg-forest text-white"
                                    : "bg-surface text-foreground"}`}>
                            Matches (3)
                </button>

               <button type="button"
                    onClick={() => setaActivetab("saved")}
                    className={`flex items-center gap-2 border border-border rounded-xl px-5 py-3 font-medium cursor-pointer
                                    ${activeTab === "saved"
                                    ? "bg-forest text-white"
                                    : "bg-surface text-foreground"}`}>
                        <Heart size={20}/>
                        Saved (0)
               </button>
            </div>

            
            {felterOptions.length === 0 && (
                <div className="mt-4 rounded-xl border border-border bg-surface p-10 text-center">
                
                    <h3 className="text-xl font-semibold text-foreground">
                        No roommates found
                    </h3>

                    <p className="mt-2 text-muted">
                        Try adjusting your filters.
                    </p>

                </div>
            )}

            <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">

                {felterOptions.map((student) => {
                    return (
                        <Cards key={student.id} roomate={student}/>
                    );
                })}

            </div>

        </section>
    );
}