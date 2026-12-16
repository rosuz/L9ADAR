import { useParams } from "react-router-dom";
import { useState, useEffect } from "react";
import { getUseById , saveProfile, sendAddfriend} from "../features/message/api";


import  { ArrowLeft,
    GraduationCap,
    MapPin,
    House,
    Bookmark,
    User,
    CalendarDays, Users, BedDouble, Wallet,
    FileText, UserPlus ,
    Sparkle , SlidersHorizontal
 } from "lucide-react"

import { Link } from "react-router-dom"



export default function RoommateProfile()
{
    const param = useParams();
    const id = param.id;

    const [profile, setProfile] = useState(null);
    const [error, setError] = useState("");
    const [requestSend, setRequestsend] = useState(false);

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


    async function handleAddperson() 
    {
        try
        {
            await sendAddfriend(id);
            setRequestsend(true);
        }
        catch(error)
        {
            console.error(error.message);
        }
    }

    useEffect(() => {
        setProfile(null);
        setError("");
        setRequestsend(false);
        loadProfile();
    }, [id]);

    if(error)
        return <h1>{error}</h1>
    if(!profile)
        return <h1>Loanding profile...</h1>


    const listing = profile.listings.find((item) => {
        return item.available === true;
    });

    return (
        <section className="mx-auto w-full max-w-6xl px-6 py-8">
        
        <div className="bg-surface border border-border rounded-2xl p-6 shadow-sm">
            <div className="bg-surface border border-border rounded-2xl p-6 shadow-sm">

                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                    <Link to="/roommates"
                            className="flex items-center gap-2 text-sm font-medium">
                        <ArrowLeft size={18}/>
                        Back to rommates
                    </Link>
                    <span className="bg-accent/10 text-forest rounded-full px-4 py-1 text-sm font-semibold">
                        ROOMMATE PROFILE - {listing ? `${listing.city}` : ""}
                    </span>
                </div>
            </div>


            <div className="flex items-center gap-8 py-6">
                <div className="size-32 shrink-0 rounded-2xl bg-accent/15
                                flex items-center justify-center text-5xl font-bold text-forest">
                    <img
                        src={profile.avatar}
                        alt={profile.name}
                        className="size-32 shrink-0 rounded-2xl object-cover"/>
                </div>
                <div className="flex-1">
                    <h1 className="text-3xl font-bold"> 
                        {profile.name}{profile.age != null && `, ${profile.age}`}
                    </h1>
                    <div className="flex items-center gap-2 mt-2">
                        <span className="flex items-center gap-2">
                            <GraduationCap size={22} className="text-forest"/>
                                {profile.profession || "Not specified"}
                        </span>
                        <span className="flex items-center gap-2 border-l border-border pl-5">
                            <MapPin size={22} className="text-forest"/>
                            {profile.city || "Not specified"}
                        </span>
                    </div>
                    <span className="inline-flex items-center gap-2 mt-3 bg-accent/15 text-forest rounded-full px-4 py-2 font-medium">
                        <House size={18}/>
                            {profile.hasPlace ? "Has a place" : "No available listing"}
                    </span>
                </div>
                <button onClick={handleSave} type="button"
                        className="border border-border p-3 rounded-xl text-forest cursor-poiter hover:bg-accent/10 transition-colors">
                    <Bookmark size={26}
                                fill={profile.saved ? "currentColor" : "none"}/>
                </button>
            </div>



            <div className="grid grid-cols-2 lg:grid-cols-4
                            gap-y-4 bg-accent/10 rounded-xl py-4
                            lg:divide-x lg:divide-border">
                <div className="flex items-center gap-2 p-3">
                    <CalendarDays size={26} className="text-forest shrink-0"/>
                    <div>
                        <p className="text-sm text-muted">
                            Move-in date
                        </p>
                        <strong className="font-semibold">
                            {profile.moveInDate
                                ? new Date(profile.moveInDate).toLocaleDateString()
                                :"Not specified"}  
                        </strong>
                    </div>
                </div>

                <div className="flex items-center gap-2 p-3">
                    <Users size={26} className="text-forest shrink-0"/>
                    <div>
                        <p className="text-sm text-muted">
                            Minimum bugdet
                        </p>
                        <strong className="font-semibold">
                            {profile.minBudget != null 
                                ? `${profile.minBudget} MAD` 
                                : "Not specified"}
                        </strong>
                    </div>
                </div>

                <div className="flex gap-3 items-center p-3">
                    <BedDouble size={26} className="text-forest shrink-0"/> 
                    <div>
                        <p className="text-sm text-muted">
                            Maximum budget
                        </p>
                        <strong className="font-semibold">
                            {profile.budget != null 
                                ? `${profile.budget} MAD`
                                : "Not specified"}
                        </strong>
                    </div>
                </div>

                <div className="flex gap-3 items-center">
                    <Wallet size={26} className="text-forest shrink-0"/>
                    <div>
                        <p className="text-sm text-muted">
                            Listing price
                        </p>
                        <strong className="font-semibold">
                            {listing ?  `${listing.price} MAD` : "Not specified"}
                        </strong>
                    </div>
                </div>
            </div>


            <div className="grid grid-cols-1 lg:grid-cols-[45fr_55fr]  gap-5 mt-6" >
                
                <div>
                    
                    <div className="border border-border rounded-2xl p-5">
                        <h2 className="flex items-center gap-3 text-lg font-semibold text-forest">
                            <User size={24}/>
                            About me 
                        </h2>
                        <p  className="mt-3 text-foreground">
                                {profile.bio || "No biography available"}
                        </p>
                    </div>

                    <div className="border border-border rounded-2xl p-5 mt-5">
                        <h2 className="flex items-center gap-3 text-lg font-semibold text-forest">
                            Languges
                        </h2>
                        <div className="flex flex-wrap gap-3 mt-4">
                            {profile.languages.map((language, index) => (
                                <span key={index}
                                className="bg-accent/15 rounded-full py-2 px-5 font-semibold">
                                        {language}
                                </span>
                            ))}
                            {profile.languages.length === 0 && "Not specified"}
                            
                        </div>
                    </div>
                
                </div>

                
                
                <div className="flex flex-col gap-5">
                    
                    <div className="border border-border rounded-2xl p-5 ">
                        <h2 className="flex items-center gap-3 text-lg font-semibold text-forest">
                            <House size={24}/>
                            Housing details
                        </h2>
                        <div className="flex items-center gap-3 mt-3 border-b border-border pb-2">
                            <MapPin size={20} className="text-forest"/>
                            <span className="flex-1">
                                Address
                            </span>
                            <span className="bg-accent/15 rounded-full px-5 py-1 text-sm font-semibold">
                                {listing?.address || "Not specified"}
                            </span>
                        </div>
                        <div className="flex items-center gap-3 mt-3 border-b border-border pb-2">
                            <Users size={20} className="text-forest"/>
                            <span className="flex-1">
                                Preferred atmosphere
                            </span>
                            <span className="bg-accent/15 rounded-full px-5 py-1 text-sm font-semibold">
                                {profile.preferences?.atmosphere || "Not specified"}
                            </span>
                        </div>
                        <div className="flex items-center gap-3 mt-3">
                            <FileText size={20} className="text-forest shrink-0"/>
                            
                            <span>Description</span>
                            
                            <p className="ml-auto mt-1 w-4/5 bg-accent/10 rounded-xl p-3 text-sm">
                                {listing?.description || "No description available"}
                            </p>
                        </div>
                    </div>

                    <div className="border border-border rounded-2xl p-5 ">

                        <h2 className="flex items-center gap-3 text-lg font-sembold text-forest">
                            <SlidersHorizontal size={24}/>
                            Living preferences 
                        </h2>
                        <div className="grid grid-cols-3 gap-2 mt-4">
                            <div className="flex flex-col items-center gap-2">
                                <Sparkle size={22} className="text-forest"/> 
                                <span className="text-sm">
                                    Cleanlines    
                                </span>
                                <span className="bg-accent/15 rounded-full px-2 py-1 text-xs font-semibold w-full text-center">
                                    {profile.preferences?.cleanliness || "Not specified"}
                                </span>
                            </div>

                            <div className="flex flex-col items-center gap-2">
                                <Users size={22} className="text-forest"/> 
                                <span className="text-sm">
                                    Socialbility    
                                </span>
                                <span className="bg-accent/15 rounded-full px-2 py-1 text-xs font-semibold w-full text-center">
                                    {profile.preferences?.sociability || "Not specified"}
                                </span>
                            </div>

                            <div className="flex flex-col items-center gap-2">

                                <House size={22} className="text-forest"/> 
                                <span className="text-sm">
                                    Atmosphere  
                                </span>
                                <span className="bg-accent/15 rounded-full px-2 py-1 text-xs font-semibold w-full text-center">
                                    {profile.preferences?.atmosphere || "Not specified"}
                                </span>

                            </div>
                        
                        </div>
                    </div>

                </div>

                <div className="col-span-full grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
                    
                    <button onClick={handleSave}
                            type="button"
                            className="flex items-center justify-center gap-3 
                            border border-border rounded-xl py-3
                            font-semibold cursor-pointer
                            hover:bg-accent/10 transition-colors">
                        <Bookmark size={20}/>
                            {profile.saved ? "Unsave Profile" : "Save profile"}
                    </button>
                    <button onClick={handleAddperson}
                            disabled={requestSend}
                            type="button"
                            className="flex items-center justify-center gap-3
                            bg-forest text-white rounded-xl py-3
                            font-semibold cursor-pointer
                            hover:bg-forest/90 transition-colors 
                            disabled:opacity-50 disabled:cursor-not-allowed">
                        <UserPlus size={20}/>
                            {requestSend ? "Request sent" : "Connect"}
                    </button>
                </div>
                
            </div>

            </div>

        </section>
    );
}
