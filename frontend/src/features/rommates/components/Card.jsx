
import { useNavigate } from "react-router-dom";


import {
    MapPin,
    GraduationCap,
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
} from "lucide-react"


export default function Cards({ roomate, onSave, 
                    friends,
                    friendRequests,
                    pendingRequests,
                    onAddFriend
})
{
    const navigate = useNavigate();

    // virifier si romate et amis ou pas 
    let isFriend = false;

    for(let i = 0; i < friends.length; i++)
    {
        if(friends[i].id == roomate.id)
        {
            isFriend = true; 
            break;
        }
    }

    // virifier si romate sur list Pending 
    let isPending = false;

    for (let i = 0; i < pendingRequests.length; i++)
    {
        if (pendingRequests[i] === roomate.id)
        {
            isPending = true;
            break;
        }
    }

    // verifier si rommate ne pas ma envoyer message 
    let hasRequest = false;

    for (let i = 0; i < friendRequests.length; i++)
    {
        if (friendRequests[i].requesterId === roomate.id)
        {
            hasRequest = true;
            break;
        }
    }

    //maintnand en vas choiser text button 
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
        <article className="bg-surface border border-border rounded-2xl p-6 shadow-sm">

            {/* 1. Profile information */}

            <div className="flex items-start gap-4">
                <div className="size-16 shrink-0 rounded-full bg-forest text-white flex items-center justify-center text-3xl font-semibold">

                    {roomate.avatar ? (
                    <img src={roomate.avatar}
                        alt={roomate.name}
                        className="size-16 rounded-full object-cover"/>
                    ) : (
                        roomate.name.charAt(0).toUpperCase()
                    )}
                
                </div>

                <div className="flex-1 min-w-0">
                    <h2 className="text-xl font-semibold text-foreground">
                        {roomate.name}{roomate.age != null && `, ${roomate.age}`}
                    </h2>
    
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-sm">
                            <span className="flex items-center gap-1">
                                <MapPin size={15}/>
                                {roomate.city || "Not specified"}
                            </span>
                            <span className="flex items-center gap-1">
                                <GraduationCap size={15}/>
                                    {roomate.profession || "Not specified"}
                            </span>
                        </div>
                          
                    <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-border/50  px-3 py-1 text-xs">
                        <House size={14}/>
                            {roomate.hasPlace ? "Has a place" : "Looking for a place"}
                    </span>
                </div>

                <div className="flex shrink-0 flex-col items-end justify-between self-stretch">
                    <button type="button"
                            onClick={() => onSave(roomate.id, roomate.saved)}
                            aria-label="Save profile"
                            className="size-9 rounded-full border border-border flex items-center justify-center cursor-pointer">
                        <Heart size={19}
                                fill={roomate.saved ? "currentColor" : "none"}
                                className={roomate.saved ? "text-red-500" : "text-muted"}/>
                    </button>
                    <span className="rounded-full bg-accent/15 border border-accent/20 px-3 py-1 text-sm font-semibold text-forest">
                        {roomate.score}% Match
                    </span>
                </div>
            </div>

            <hr className="border-border mt-3"/>

            {/* 2. Budget and move-in */}

            <div  className="grid grid-cols-2 divide-x divide-border py-4">
                <div className="flex items-center gap-3 pr-3">
                    <p className="text-sm text-muted">
                        <Wallet size={20}/>
                        Maximum budget
                    </p>
                    <strong  className="text-lg font-semibold">
                        {roomate.budget != null
                            ? `${roomate.budget} MAD`
                            : "Not specified"}
                    </strong>
                </div>
                <div className="flex items-start gap-3 pl-4">
                    <CalendarDays size={20}/>
                    <div>
                        <p className="text-sm text-muted">Move-in</p>
                        <strong className="text-lg font-semibold">
                            {roomate.moveInDate ? new Date(roomate.moveInDate).toLocaleDateString()
                            : "Not specified"}
                        </strong>
                    </div>
                </div>
            </div>

            <hr className="border-border"/>

            {/* 3. Living preferences */}

            <div className="py-4 space-y-3">
                <h3 className="font-semibold">
                    Living preferences
                </h3>

                <div className="flex items-center gap-3">
                    <Sparkles size={18}/>
                    <span className="flex-1">
                        Cleanliness
                    </span>
                    <span className="bg-accent/10 border border-border rounded-full px-3 py-1 text-sm min-w-24 text-center">
                        {roomate.preferences?.cleanliness || "Not specified"}
                    </span>
                </div>

                <div className="flex items-center gap-3">
                    <Users size={18}/>
                    <span className="flex-1">
                        Sociability
                    </span>
                    <span className="bg-accent/10 border border-border rounded-full px-3 py-1 text-sm min-w-24 text-center">
                        {roomate.preferences?.sociability || "Not specified"}
                    </span>
                </div>

                <div className="flex items-center gap-3">
                    <Volume2 size={18}/>
                    <span className="flex-1">
                        Home atmosphere
                    </span>
                    <span className="bg-accent/10 border border-border rounded-full px-3 py-1 text-sm min-w-24 text-center">
                        {roomate.preferences?.atmosphere || "Not specified"}
                    </span>
                </div>
        
                <div className="flex items-center gap-3">
                    <Cigarette size={18}/>
                    <span className="flex-1">
                        Smoking
                    </span>
                    <span className="bg-accent/10 border border-border rounded-full px-3 py-1 text-sm min-w-24 text-center">
                        {roomate.preferences?.smoking || "Not specified"}
                    </span>
                </div>

                <div className="flex items-center gap-3">
                    <DoorOpen size={18}/>
                    <span className="flex-1">
                        Guests
                    </span>
                    <span className="bg-accent/10 border border-border rounded-full px-3 py-1 text-sm min-w-24 text-center">
                        {roomate.preferences?.guests || "Not specified"}
                    </span>
                </div>

                <div className="flex items-center gap-3">
                    <PawPrint size={18}/>
                    <span className="flex-1">
                        Pets
                    </span>
                    <span className="bg-accent/10 border border-border rounded-full px-3 py-1 text-sm min-w-24 text-center">
                        {roomate.preferences?.pets || "Not specified"}
                    </span>
                </div>
            
            </div>

            <hr className="border-border"/>

            {/* 5. Actions */}
        
            <div className="grid grid-cols-2 gap-3 mt-3">
                <button 
                    onClick={() => navigate(`/roommates/${roomate.id}`)}
                    type="button" 
                        className="flex items-center justify-center gap-2 border border-border rounded-xl py-3 font-medium cursor-pointer hover:bg-background transition-colors">
                    <Eye size={20}/>
                    View profile
                </button>
                <button 
                    onClick={handleClick}
                    disabled={!isFriend && (isPending || hasRequest)}
                    type="button"
                        className="flex items-center justify-center gap-2 bg-forest text-white rounded-xl py-3 font-medium cursor-pointer hover:bg-forest/90 transition-colors">
                    {buttonIcone}
                    {buttonText}
                </button>
            </div>

        </article>
    );
}
