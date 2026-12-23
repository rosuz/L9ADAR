import { House, MapPin } from "lucide-react";

export default function HousingGallery({ profile })
{
    return (
        <div className="border border-border rounded-2xl p-5">

            <h2 className="flex items-center gap-3 text-lg font-semibold text-forest">
                <House size={24}/>
                Housing details
            </h2>

            {profile.housingPhoto.length && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
                    {profile.housingPhoto.map((photo, index) =>(

                        <img
                            src={photo}
                            key={index}
                            alt="Housing photo"
                            className="w-full h-64 object-cover rounded-xl"
                        />
                    ) )} 
                </div>
            )}

<<<<<<< Updated upstream
            <p className="flex items-center gap-2 mt-4">
                <MapPin size={20} className="text-forest"/>
=======
            <p className="flex min-w-0 items-center gap-2 mt-4 wrap-anywhere">
                <MapPin size={20} className="shrink-0 text-primary"/>
>>>>>>> Stashed changes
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