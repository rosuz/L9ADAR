import { useState } from "react";


import { Search,
    ChevronDown,
    SlidersHorizontal
 } from "lucide-react";


export default function Filter({ onSearch })
{
    const [budget, setBudget] = useState("");
    const [city, setCity] = useState("");
    const [matchscore, setMatchscore] = useState("0");

    function Resethandler()
    {
        setBudget("");
        setCity("");
        setMatchscore("0");

        onSearch({
            city: "",
            budget: "",
            matchscore: "0",
        });
    }

    function handlersubmit(event)
    {
        event.preventDefault();
        onSearch({city, budget, matchscore});
    }

    return (
        <div className="flex flex-col md:flex-row gap-4">
            <div className="flex flex-1 items-center gap-3 border border-border bg-surface rounded-xl px-4 py-3">
                <Search size={20}/>
                <input
                    type="text"
                    placeholder="Search by name, profession, interests..."
                    className="w-full min-w-0 outline-none bg-transparent"
                />
            </div>

            <div>
                <select className="appearance-none w-full bg-surface border border-border rounded-xl pl-4 pr-10 py-3 cursor-pointer">
                    <option>Best Match</option>
                    <option>Lowest Budget</option>
                    <option>Highest Budget</option>
                </select>

                <ChevronDown size={18}
                            className="absolute right-3 top-1/2 -translate-y-1/2 pointer-event-none"/>
            </div>
            <button type="button"
                    className="flex items-center justify-center gap-2 shrink-0 bg-surface border border-border rounded-xl px-4 py-3 font-medium cursor-pointer hover:bg-background transition-colors">
                <SlidersHorizontal size={20}/>
                Edit Preferences
            </button>
        </div>
    );
}