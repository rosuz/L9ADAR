import Cards from "../features/rommates/components/Card";

import Filter from "../features/rommates/components/Filters";
import { useState, useEffect } from "react";
import { getMe, getUsers } from "../features/message/api_admin";
import { saveProfile } from "../features/message/api";
import { Users, Target, Heart } from "lucide-react";


export default function Roommates({friends,
                                friendRequests,
                                pendingRequests,
                                onAddFriend})
{
    const [activeTab, setaActivetab] = useState("matches");
    const [users, setUsers] = useState([]);
    const [userConnect, setUserconnect] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    

    async function loadRoommates() 
    {
        try{
            const me = await getMe();
            const data = await getUsers();

            setUserconnect(me);
            setUsers(data.filter(user => user.id !== me.id));
        }
        catch(error){
            setError(error.message);
        }
        finally{
            setLoading(false);
        }
    }

    useEffect(() => {
        loadRoommates()
    }, []);


    // algo calcul porsentagge

    function calculMatch(roomate)
    {
        let shared = 0;
        
        const my = userConnect?.preferences;
        const other = roomate?.preferences;

        if(my?.cleanliness && my.cleanliness === other?.cleanliness)
            shared++;

        if(my?.sociability && my.sociability === other?.sociability)
            shared++;
        if(my?.atmosphere && my.atmosphere === other?.atmosphere)
            shared++;

        return{
            sharedPreferences: shared,
            matchscore: Math.round((shared / 3) * 100)
        }

    }

    // Ajouter les variable calculer sur data users ( users + calculscore) et return nouveaux objet qui contient tous les infos
    
    const roommates = users.map((user) => {
        const match = calculMatch(user);
        
        return{
            ...user,
            ...match,
        }
    });
    
    const matches = roommates.filter((user) => user.matchscore >= 50);
    const saved = roommates.filter((user) => user.saved === true);
    
    
    // choisir le tab active et afficher les resultats selon le tab active
    let displayRoommates = roommates;
    if(activeTab === "matches")
        displayRoommates = matches;
    else if(activeTab === "saved")
        displayRoommates = saved;

    

    // System filter les resultats selon les criteres de recherche (city, budget)
    const [Filtervalue, setFiltervalue] = useState({
        city: "",
        budget: "",
        matchscore: "0"
    });

    function hanleSearch(value)
    {
        setFiltervalue(value);
    }

    const filteredRoommates = displayRoommates.filter(user => {

        const citySearch =
            Filtervalue.city.trim() === "" ||
            user.city?.trim().toLowerCase() === Filtervalue.city.trim().trim().toLowerCase();

        const budgetSearch =
            Filtervalue.budget === "" ||
            (user.budget != null && user.budget <= Number(Filtervalue.budget));

        return citySearch && budgetSearch;
    });


    // function to save or unsave a profile
    async function handleSave(id, saved)
    {
        try {
            await saveProfile(id, saved);

            setUsers(previous =>
                previous.map(user =>
                    user.id === id
                        ? { ...user, saved: !saved }
                        : user
                )
            );
        }
        catch(error) {
            console.error(error.message);
        }
    }

    function handleTab(tab)
    {
        setaActivetab(tab);
        setFiltervalue({city: "", budget: ""});
    }

    if(loading)
        return <h1>Loading roommates...</h1>
    if(error)
        return <h1>{error}</h1>

    return (
        <section className="mx-auto w-full max-w-7xl max-w- px-6 lg:px-16 py-10">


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

            <Filter key={activeTab} onSearch={hanleSearch}/>

            <div className="mt-8 flex gap-4">
               <button type="button"
                         onClick={() => handleTab("discover")}
                        className={`flex items-center gap-2 border border-border
                                 rounded-xl px-5 py-3 font-medium cursor-pointer
                            ${activeTab === "discover"
                            ? "bg-forest text-white"
                            : "bg-surface text-foreground"}`}
                       >
                            <Users size={20}/>
                            Discover ({roommates.length})
               </button>

                <button type="button"
                        onClick={() => handleTab("matches")}
                        className={`flex items-center gap-2 border border-border rounded-xl px-5 py-3 font-medium cursor-pointer
                                    ${activeTab === "matches"
                                    ? "bg-forest text-white"
                                    : "bg-surface text-foreground"}`}>
                            Matches ({matches.length})
                </button>

               <button type="button"
                    onClick={() => handleTab("saved")}
                    className={`flex items-center gap-2 border border-border rounded-xl px-5 py-3 font-medium cursor-pointer
                                    ${activeTab === "saved"
                                    ? "bg-forest text-white"
                                    : "bg-surface text-foreground"}`}>
                        <Heart size={20}/>
                        Saved ({saved.length})
               </button>
            </div>

            <p className="mt-4 text-sm text-muted">
                {filteredRoommates.length} roommates found
            </p>
            {filteredRoommates.length === 0 && (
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

                {filteredRoommates.map((user) => {
                    return (
                <Cards key={user.id} roomate={user} onSave={handleSave}
                            friends={friends}
                            friendRequests={friendRequests}
                            pendingRequests={pendingRequests}
                            onAddFriend={onAddFriend}/>
                    );
                })}

            </div>

        </section>
    );
}