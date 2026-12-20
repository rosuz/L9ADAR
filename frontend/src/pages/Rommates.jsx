import Cards from "../features/rommates/components/Card";

import Filter from "../features/rommates/components/Filters";
import { useState, useEffect } from "react";
import { getMe, getUsers, getRecommendations, getSaveProfiles } from "../features/message/api_admin";
import { saveProfile } from "../features/message/api";
import { Users, Target, Heart } from "lucide-react";
import { getPendings } from "../features/message/api_admin";


export default function Roommates({friends,
                                friendRequests,
                                pendingRequests,
                                onAddFriend})
{
    
    const [recommendations, setRecommendations] = useState([]);

    const [saveProfiles, setSaveprofiles] = useState([]);

    const [activeTab, setActive] = useState("discover");

    const [filters, setFilters] = useState( {city: "", budget:""} );

    


    async function loadingSaveprofiles()
    {   
        try
        {
            const data = await getSaveProfiles();
            setSaveprofiles(data);
        }
        catch(error)
        {   
            console.log(error.message)
        }

    }

    async function loadRecommendation(city)
    {
        try{
            const data = await getRecommendations(city);
            setRecommendations(data);
            console.log(data);
        }
        catch(error){
            console.log(error.message)
        }
        
    }

    async function handlerSave(id, saved) 
    {
        try
        {
            await saveProfile(id, saved);
            await loadingSaveprofiles();
            await loadRecommendation(filters.city);
        }
        catch(error)
        {
            console.log(error.message);
        }
    }

    async function handleSearch(data)
    {
        setFilters(data);
        await loadRecommendation(data.city);
    }

    useEffect(() => {
        loadRecommendation("");
        loadingSaveprofiles();
    }, []);
    
    let tablAffiche = recommendations
    
    if(activeTab === "saved")
        tablAffiche = saveProfiles;
    else if(activeTab === "friends")
        tablAffiche = friends;
    

    if(activeTab === "discover" && filters.budget !== "")
    {
        tablAffiche = tablAffiche.filter((profil) => {
            return profil.budget <= Number(filters.budget);
        })
    }

    return (
        <section className="mx-auto w-full max-w-356 px-4 sm:px-8 lg:px-14 py-10">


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

            <Filter key={activeTab} onSearch={handleSearch}/>

            <div className="mt-8 flex gap-4">
               <button type="button"
                         onClick={() => setActive("discover")}
                        className={`flex items-center gap-2 border border-border
                                 rounded-xl px-5 py-3 font-medium cursor-pointer
                            ${activeTab === "discover"
                            ? "bg-forest text-white"
                            : "bg-surface text-foreground"}`}
                       >
                            <Users size={20}/>
                            Discover ({recommendations.length})
               </button>

                <button type="button"
                        onClick={() => setActive("friends")}
                        className={`flex items-center gap-2 border border-border rounded-xl px-5 py-3 font-medium cursor-pointer
                                    ${activeTab === "friends"
                                    ? "bg-forest text-white"
                                    : "bg-surface text-foreground"}`}>
                            Friends ({friends.length})
                </button>

               <button type="button"
                    onClick={() => setActive("saved")}
                    className={`flex items-center gap-2 border border-border rounded-xl px-5 py-3 font-medium cursor-pointer
                                    ${activeTab === "saved"
                                    ? "bg-forest text-white"
                                    : "bg-surface text-foreground"}`}>
                        <Heart size={20}/>
                        Saved ({saveProfiles.length})
               </button>
            </div>

            <p className="mt-4 text-sm text-muted">
                {tablAffiche.length} roommates found
            </p>
            {tablAffiche.length === 0 && (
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

                {tablAffiche.map((user) => {
                    return (
                <Cards key={user.id} roomate={user} onSave={handlerSave}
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