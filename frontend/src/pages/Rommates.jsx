import Cards from "./Roommates/Card.jsx";

import Filter from "./Roommates/Filters.jsx";
import { useState, useEffect } from "react";
import { getRecommendations, getSaveProfiles } from "./Roommates/roommatesApi.js";
import { saveProfile } from "./view-profils/profileApi.js";
import { Users, Heart } from "lucide-react";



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
            console.error(error.message)
        }

    }

    async function loadRecommendation(city)
    {
        try{
            const data = await getRecommendations(city);
            setRecommendations(data);
        }
        catch(error){
            console.error(error.message)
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
            console.error(error.message);
        }
    }

    async function handleSearch(data)
    {
        setFilters(data);
        await loadRecommendation(data.city);
    }

    useEffect(() => {
        loadRecommendation(filters.city);
        loadingSaveprofiles();
    }, [friends]);
    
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

                <p className="mt-2 text-lg text-foreground-secondary">
                    Compare living habits, see where you align,
                    and chat before you meet.
                </p>
            </div>

            <Filter key={activeTab} onSearch={handleSearch}/>

            <div className="mt-8 flex gap-4 max-sm:flex-wrap">
               <button type="button"
                         onClick={() => setActive("discover")}
                        className={`flex items-center gap-2 border border-line
                                 rounded-xl px-5 py-3 font-medium cursor-pointer
                            ${activeTab === "discover"
                            ? "bg-primary text-background"
                            : "bg-background text-foreground"}`}
                       >
                            <Users size={20}/>
                            Discover ({recommendations.length})
               </button>

                <button type="button"
                        onClick={() => setActive("friends")}
                        className={`flex items-center gap-2 border border-line rounded-xl px-5 py-3 font-medium cursor-pointer
                                    ${activeTab === "friends"
                                    ? "bg-primary text-background"
                                    : "bg-background text-foreground"}`}>
                            Friends ({friends.length})
                </button>

               <button type="button"
                    onClick={() => setActive("saved")}
                    className={`flex items-center gap-2 border border-line rounded-xl px-5 py-3 font-medium cursor-pointer
                                    ${activeTab === "saved"
                                    ? "bg-primary text-background"
                                    : "bg-background text-foreground"}`}>
                        <Heart size={20}/>
                        Saved ({saveProfiles.length})
               </button>
            </div>

            <p className="mt-4 text-sm text-foreground-secondary">
                {tablAffiche.length} roommates found
            </p>
            {tablAffiche.length === 0 && (
                <div className="mt-4 rounded-xl border border-line bg-background p-10 text-center">
                
                    <h3 className="text-xl font-semibold text-foreground">
                        No roommates found
                    </h3>

                    <p className="mt-2 text-foreground-secondary">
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