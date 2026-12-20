import { CalendarDays, Users, BedDouble, Wallet } from "lucide-react";

export default function HousingInfo({ profile })
{
    if (profile.hasPlace)
    {
        return (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 bg-accent/10 rounded-xl p-4">

                <div className="flex items-center gap-3">
                    <Wallet size={26} className="text-forest"/>
                    <div>
                        <p className="text-sm text-muted">Monthly rent</p>
                        <p className="font-semibold">{profile.rent ?? "Not specified"} {profile.rent != null && "MAD"}</p>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <CalendarDays size={26} className="text-forest"/>
                    <div>
                        <p className="text-sm text-muted">Available from</p>
                        <p className="font-semibold">
                            {profile.availableFrom
                                ? new Date(profile.availableFrom).toLocaleDateString()
                                : "Not specified"}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <Users size={26} className="text-forest"/>
                    <div>
                        <p className="text-sm text-muted">Current residents</p>
                        <p className="font-semibold">{profile.currentResidents ?? "Not specified"}</p>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <BedDouble size={26} className="text-forest"/>
                    <div>
                        <p className="text-sm text-muted">Available spots</p>
                        <p className="font-semibold">{profile.availableSpots ?? "Not specified"}</p>
                    </div>
                </div>

            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-accent/10 rounded-xl p-4">

            <div className="flex items-center gap-3">
                <CalendarDays size={26} className="text-forest"/>
                <div>
                    <p className="text-sm text-muted">Move-in date</p>
                    <p className="font-semibold">
                        {profile.moveInDate
                            ? new Date(profile.moveInDate).toLocaleDateString()
                            : "Not specified"}
                    </p>
                </div>
            </div>

            <div className="flex items-center gap-3">
                <Wallet size={26} className="text-forest"/>
                <div>
                    <p className="text-sm text-muted">Minimum budget</p>
                    <p className="font-semibold">
                        {profile.minBudget != null
                            ? `${profile.minBudget} MAD`
                            : "Not specified"}
                    </p>
                </div>
            </div>

            <div className="flex items-center gap-3">
                <Wallet size={26} className="text-forest"/>
                <div>
                    <p className="text-sm text-muted">Maximum budget</p>
                    <p className="font-semibold">
                        {profile.budget != null
                            ? `${profile.budget} MAD`
                            : "Not specified"}
                    </p>
                </div>
            </div>

        </div>
    );
}