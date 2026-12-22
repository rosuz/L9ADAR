import { ProfileAvatar } from "../../components/ProfileAvatar.jsx";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { removeFriend } from "../../features/message/api.js";


import {
    GraduationCap,
    MapPin,
    House,
    Bookmark, UserRoundMinus , ArrowLeft
} from "lucide-react";

export default function ProfileHeader({profile, onSave, isFriend})
{
    const navigate = useNavigate();

    async function handleRemoveFriend()
    {
        try
        {
            await removeFriend(profile.id);
            navigate("/roommates");
        }
        catch (error) {
            console.error(error.message);
        }
    }

    return(
        <div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                <Link to="/roommates" className="flex items-center gap-2">
                    <ArrowLeft size={18} />
                    Back to roommates
                </Link>
                
                {isFriend && (
                    <button type="button"
                            onClick={handleRemoveFriend}
                            className="flex items-center gap-2 bg-red-50 text-red-600
                                       rounded-full px-4 py-2 text-sm font-semibold
                                       hover:bg-red-100 cursor-pointer transition-colors">
                        <UserRoundMinus size={18} />
                        Remove friend
                    </button>
                )}  

            </div>
            <div className="flex flex-wrap items-center gap-4 py-6 sm:gap-6">

                <ProfileAvatar
                    photo={profile.avatar}
                    className="size-32 rounded-2xl border-3 border-background bg-background-secondary text-foreground sm:size-36"
                />

                <div className="min-w-0 flex-1">
                    <h1 className="text-4xl leading-tight font-bold">
                        {profile.name}, {profile.age}
                    </h1>

                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
                        <p className="flex items-center gap-2 text-base sm:text-lg">
                            <GraduationCap className="size-6 shrink-0 text-forest"/>
                            {profile.profession}
                        </p>

                        <p className="flex items-center gap-2 text-base sm:text-lg">
                            <MapPin className="size-6 shrink-0 text-forest"/>
                            {profile.city}
                        </p>
                    </div>

                    <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-accent/15 px-4 py-2 text-base font-medium text-forest sm:text-lg">
                        <House className="size-5 shrink-0"/>
                        {profile.hasPlace ? "Has a place" : "Looking for a place"}
                    </p>
                </div>

                <button
                    type="button"
                    onClick={onSave}
                    className="ml-auto shrink-0 cursor-pointer rounded-xl border border-border p-3 text-forest"
                >
                    <Bookmark
                        size={26}
                        fill={profile.saved ? "currentColor" : "none"}
                    />
                </button>

            </div>
        </div>
    )
}