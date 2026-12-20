import { House, MapPin } from "lucide-react";

export default function HousingGallery({ profile })
{
    return (
        <div className="border border-border rounded-2xl p-5">

            <h2 className="flex items-center gap-3 text-lg font-semibold text-forest">
                <House size={24}/>
                Housing details
            </h2>

            {profile.housingPhoto && (
                <img
                    src={profile.housingPhoto}
                    alt="Housing photo"
                    className="block h-auto w-full rounded-xl mt-4"
                />
            )}

            <p className="flex items-center gap-2 mt-4">
                <MapPin size={20} className="text-forest"/>
                {profile.neighborhood}, {profile.city}
            </p>

            <div className="border-t border-border mt-4 pt-4">
                <h2 className="font-semibold">
                    About the place
                </h2>

                <p className="text-muted mt-2">
                    {profile.housingDescription || "No description available"}
                </p>
            </div>

        </div>
    );
}