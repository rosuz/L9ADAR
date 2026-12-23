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

        <div className="flex flex-1 items-center gap-3 border border-line bg-background rounded-xl px-4 py-3">
            <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full outline-none bg-transparent"
            >
                <option value="">Default city</option>
                <option value="Agadir">Agadir</option>
                <option value="Casablanca">Casablanca</option>
                <option value="El Jadida">El Jadida</option>
                <option value="Fes">Fes</option>
                <option value="Kenitra">Kenitra</option>
                <option value="Marrakech">Marrakech</option>
                <option value="Meknes">Meknes</option>
                <option value="Oujda">Oujda</option>
                <option value="Rabat">Rabat</option>
                <option value="Salé">Salé</option>
                <option value="Tangier">Tangier</option>
                <option value="Tetouan">Tetouan</option>
            
            </select>
        </div>

        <div className="flex flex-1 items-center gap-3 border border-line bg-background rounded-xl px-4 py-3">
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
                className="flex items-center justify-center gap-2 bg-primary text-background rounded-xl px-6 py-3 cursor-pointer">
            <Search size={20}/>
            Search
        </button>

        <button type="button"
                onClick={Resethandler}
                className="bg-background border border-line rounded-xl px-6 py-3 cursor-pointer hover:bg-background-secondary">
            Reset
        </button>

    </form>
    );
}