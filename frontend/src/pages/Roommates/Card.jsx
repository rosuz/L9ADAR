
import { useNavigate } from "react-router-dom";
import { ProfileAvatar } from "../../components/ProfileAvatar.jsx";


import {
    MapPin,
    House,
    Heart,
    Wallet,
    CalendarDays,
    Sparkles,
    Users,
    Volume2, 
    Eye,
    MessageCircle,
    Clock,
    UserPlus,
    Cigarette,
    DoorOpen,
    PawPrint,
    UserRoundMinus, BedDouble
} from "lucide-react"


export default function Cards({ roomate, onSave, 
                    friends,
                    friendRequests,
                    pendingRequests,
                    onAddFriend
})
{
    const navigate = useNavigate();

    let isFriend = false;

    for(let i = 0; i < friends.length; i++)
    {
        if(friends[i].id == roomate.id)
        {
            isFriend = true; 
            break;
        }
    }

    let isPending = false;

    for (let i = 0; i < pendingRequests.length; i++)
    {
        if (pendingRequests[i] === roomate.id)
        {
            isPending = true;
            break;
        }
    }

    let hasRequest = false;

    for (let i = 0; i < friendRequests.length; i++)
    {
        if (friendRequests[i].requesterId === roomate.id)
        {
            hasRequest = true;
            break;
        }
    }

    let buttonText = "Add Friend";
    let buttonIcone = <UserPlus size={20}/>

    if (isFriend)
    {
        buttonText = "Message";
        buttonIcone = <MessageCircle size={20}/>
    }
    else if (isPending || hasRequest)
    {
        buttonIcone = <Clock size={20}/>
        buttonText = "Pending";
    }

    function handleClick()
    {
        if (isFriend)
            navigate("/message", { state: { user: roomate } });
        else if (!isPending && !hasRequest)
            onAddFriend(roomate.id);
    }

    return (
       <article className="bg-background border border-line rounded-2xl p-5 shadow-sm">

        <div className="flex items-start gap-4">
        
            <div className="relative shrink-0">
                <ProfileAvatar
                    photo={roomate.avatar}
                    className="size-24 rounded-2xl"
                />
    
                {roomate.online && (
                    <span className="absolute bottom-0 right-0 size-4 bg-green-500 border-2 border-background rounded-full"/>
                )}
            </div>
            
            <div className="flex-1 min-w-0">
            
                <div className="flex items-center justify-between gap-2">
                    <h2 className="min-w-0 wrap-anywhere text-xl font-bold">
                        {roomate.name}
                        {roomate.age != null && `, ${roomate.age}`}
                    </h2>
            
                    <button
                        type="button"
                        onClick={() => onSave(roomate.id, roomate.saved)}
                        aria-label={roomate.saved ? "Unsave profile" : "Save profile"}
                        className="shrink-0 border border-line rounded-full p-2 cursor-pointer"
                    >
                        <Heart
                            size={19}
                            fill={roomate.saved ? "currentColor" : "none"}
                            className={roomate.saved ? "text-red-500" : "text-foreground-secondary"}
                        />
                    </button>
                </div>
            
                <div className="flex items-center gap-1 mt-1 text-sm text-foreground-secondary">
                    <MapPin size={16}/>
                    {roomate.city || "Not specified"}
                </div>
            
                <div className="flex flex-wrap gap-2 mt-3">
            
                    <span className="flex items-center gap-1 bg-background-secondary text-primary rounded-full px-3 py-1 text-xs">
                        <House size={14}/>
                        {roomate.hasPlace ? "Has a place" : "Looking for a place"}
                    </span>
            
                    {roomate.isFriend ? (
                        <button
                            type="button"
                            title="Remove friend"
                            className="p-2 rounded-full text-red-500
                                       hover:bg-red-100 cursor-pointer"
                        >
                            <UserRoundMinus size={22} />
                        </button>
                    ) : (
                        roomate.score != null && (
                            <span className="bg-accent text-primary rounded-full px-3 py-1 text-xs font-semibold">
                                {roomate.score}% Match
                            </span>
                        )
                    )}
    
                </div>
    
            </div>
        </div>
            
        <hr className="border-line mt-4"/>
            
        <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-line py-4">

            {roomate.hasPlace ? (
                <>
                    <div className="flex items-center gap-3 pr-3">
                        <Wallet size={24} className="text-primary shrink-0"/>
            
                        <div>
                            <p className="text-sm text-foreground-secondary">Monthly rent</p>
                            <strong className="font-semibold">
                                {roomate.rent != null
                                    ? `${roomate.rent} MAD`
                                    : "Not specified"}
                            </strong>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 pl-0 pt-3 sm:pl-4 sm:pt-0">
                        <BedDouble size={24} className="text-primary shrink-0"/>

                        <div>
                            <p className="text-sm text-foreground-secondary">Available spots</p>
                            <strong className="font-semibold">
                                {roomate.availableSpots ?? "Not specified"}
                            </strong>
                        </div>
                    </div>
                </>
            ) : (
                <>
                    <div className="flex items-center gap-3 pr-3">
                        <Wallet size={24} className="text-primary shrink-0"/>

                        <div>
                            <p className="text-sm text-foreground-secondary">Budget</p>
                            <strong className="font-semibold">
                                {roomate.budget != null
                                    ? `${roomate.budget} MAD`
                                    : "Not specified"}
                            </strong>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 pl-0 pt-3 sm:pl-4 sm:pt-0">
                        <CalendarDays size={24} className="text-primary shrink-0"/>

                        <div>
                            <p className="text-sm text-foreground-secondary">Move-in</p>
                            <strong className="font-semibold">
                                {roomate.moveInDate
                                    ? new Date(roomate.moveInDate).toLocaleDateString()
                                    : "Not specified"}
                            </strong>
                        </div>
                    </div>
                </>
            )}

        </div>
                        
        <hr className="border-line"/>
                        
        <div className="py-4">
                        
            <h3 className="font-semibold mb-3">
                Living preferences
            </h3>
                        
            <div className="flex flex-wrap gap-2">
                        
                {roomate.preferences?.cleanliness && (
                    <span className="flex items-center gap-2 bg-background-secondary rounded-full px-3 py-2 text-xs">
                        <Sparkles size={16}/>
                        {roomate.preferences.cleanliness}
                    </span>
                )}
    
                {roomate.preferences?.sociability && (
                    <span className="flex items-center gap-2 bg-background-secondary rounded-full px-3 py-2 text-xs">
                        <Users size={16}/>
                        {roomate.preferences.sociability}
                    </span>
                )}
    
                {roomate.preferences?.atmosphere && (
                    <span className="flex items-center gap-2 bg-background-secondary rounded-full px-3 py-2 text-xs">
                        <Volume2 size={16}/>
                        {roomate.preferences.atmosphere}
                    </span>
                )}
    
                {roomate.preferences?.smoking && (
                    <span className="flex items-center gap-2 bg-background-secondary rounded-full px-3 py-2 text-xs">
                        <Cigarette size={16}/>
                        {roomate.preferences.smoking}
                    </span>
                )}
    
                {roomate.preferences?.guests && (
                    <span className="flex items-center gap-2 bg-background-secondary rounded-full px-3 py-2 text-xs">
                        <DoorOpen size={16}/>
                        {roomate.preferences.guests}
                    </span>
                )}
    
                {roomate.preferences?.pets && (
                    <span className="flex items-center gap-2 bg-background-secondary rounded-full px-3 py-2 text-xs">
                        <PawPrint size={16}/>
                        {roomate.preferences.pets}
                    </span>
                )}
    
            </div>
        </div>
            
        <hr className="border-line"/>
            
        <div className="grid grid-cols-2 gap-3 mt-4">
            
            <button
                type="button"
                onClick={() => navigate(`/roommates/${roomate.id}`)}
                className="flex items-center justify-center gap-2 border border-line rounded-xl py-3 font-medium cursor-pointer hover:bg-background-secondary"
            >
                <Eye size={20}/>
                View profile
            </button>
            
            <button
                type="button"
                onClick={handleClick}
                disabled={!isFriend && (isPending || hasRequest)}
                className="flex items-center justify-center gap-2 bg-primary text-background rounded-xl py-3 font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
                {buttonIcone}
                {buttonText}
            </button>
            
        </div>
            
    </article>
    );
}
