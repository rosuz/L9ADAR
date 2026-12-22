import { useParams, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { getUseById, saveProfile } from "./view-profils/profileApi.js";


import ProfileHeader from "./view-profils/ProfileHeader.jsx";
import HousingInfo from "./view-profils/HousingInfo.jsx";
import HousingGallery from "./view-profils/HousingGallery.jsx";
import AboutProfile from "./view-profils/AboutProfile.jsx";
import LivingPreferences from "./view-profils/LivingPreferences.jsx";

import  { Bookmark,
     UserPlus, MessageCircle, Clock,
 } from "lucide-react"



export default function RoommateProfile( {friends,
                                        friendRequests,
                                        pendingRequests,
                                        onAddFriend})
{
    const param = useParams();
    const id = param.id;
    const navigate = useNavigate();

    const [profile, setProfile] = useState(null);
    const [error, setError] = useState("");
    

    async function loadProfile()
    {
        try
        {   const data = await getUseById(id);
            setProfile(data);

        }
        catch (error)
        {   
            setError(error.message);
        }
    }
    
    async function handleSave()
    {
        try{
            await saveProfile(id, profile.saved);

            setProfile( previous => ({
                ...previous,
                saved: !previous.saved
            }));
        }
        catch (error)
        {
            console.error(error.message);
        }
    }

    useEffect(() => {
        setProfile(null);
        setError("");
        loadProfile();
    }, [id]);

    if(error)
        return <h1>{error}</h1>
    if(!profile)
        return <h1>Loanding profile...</h1>

    let isFriend = false;
    let isPending = false;
    let hasRequest = false;

    for (let i = 0; i < friends.length; i++)
    {
        if (friends[i].id === profile.id)
        {
            isFriend = true;
            break;
        }
    }

    for (let i = 0; i < pendingRequests.length; i++)
    {
        if (pendingRequests[i] === profile.id)
        {
            isPending = true;
            break;
        }
    }

    for (let i = 0; i < friendRequests.length; i++)
    {
        if (friendRequests[i].requesterId === profile.id)
        {
            hasRequest = true;
            break;
        }
    }
    
    let buttonText = "Add Friend";
    let buttonIcone = <UserPlus size={20}/>

    if (isFriend)
    {
        buttonIcone = <MessageCircle size={20}/>;
        buttonText = "Message";
    }
        else if (isPending || hasRequest)
    {
        buttonIcone = <Clock size={20}/>;
        buttonText = "Pending";
    }


    function handleClick()
    {
        if (isFriend)
            navigate("/message", { state: { user: profile } });
        else if (!isPending && !hasRequest)
            onAddFriend(profile.id);
    }


    return (
        <section className="mx-auto w-full max-w-356 px-4 sm:px-8 lg:px-14 py-10 flex flex-1 flex-col">
            <div className="bg-surface border border-border rounded-2xl p-6 flex flex-1 flex-col justify-between gap-6">
                
                <ProfileHeader profile={profile} onSave={handleSave}  isFriend={isFriend}/>
                <HousingInfo profile={profile}/>
                {profile.hasPlace && (
                    <HousingGallery profile={profile}/>
                )
                }
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    
                    <AboutProfile profile={profile}/>
                    <LivingPreferences preferences={profile.preferences}/>

                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    
                    <button type="button"
                            onClick={handleSave}
                            className="flex items-center justify-center gap-3 border border-border rounded-xl py-3 font-semibold cursor-pointer">
                                <Bookmark size={20}/>
                        {profile.saved ? "Unsave profile" : "Save profile"}
                    </button>
                    
                    <button type="button"
                            onClick={handleClick}
                            className="flex items-center justify-center gap-3 bg-forest text-white rounded-xl py-3 font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed" >
                                {buttonIcone}
                                {buttonText}
                    </button>
                </div>


            </div>
        </section>
    ); 
}
