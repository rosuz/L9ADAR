import { useState } from "react";
import { Search } from "lucide-react";


export default function Filter({ onSearch })
{
    const [budget, setBudget] = useState("");
    const [city, setCity] = useState("");

    function handlersubmit(event)
    {
        event.preventDefault();
        onSearch({city, budget});
    }

    function handlersubmit(event)
    {
        event.preventDefault();
        onSearch({city: city.trim(), budget});
    }
    
    function Resethandler()
    {
        setCity("");
        setBudget("");

        onSearch({
            city: "",
            budget: ""
        });
    }
    return (
        <form onSubmit={handlersubmit}
          className="flex flex-col md:flex-row gap-4">

        <div className="flex flex-1 items-center gap-3 border border-border bg-surface rounded-xl px-4 py-3">
            <input
                type="text"
                placeholder="City"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full outline-none bg-transparent"
            />
        </div>

        <div className="flex flex-1 items-center gap-3 border border-border bg-surface rounded-xl px-4 py-3">
            <input
                type="number"
                min="0"
                placeholder="Maximum budget (MAD)"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="w-full outline-none bg-transparent"
            />
        </div>

        <button type="submit"
                className="flex items-center justify-center gap-2 bg-accent text-white rounded-xl px-6 py-3 cursor-pointer">
            <Search size={20}/>
            Search
        </button>

        <button type="button"
                onClick={Resethandler}
                className="bg-surface border border-border rounded-xl px-6 py-3 cursor-pointer hover:bg-background">
            Reset
        </button>

    </form>
    );
}