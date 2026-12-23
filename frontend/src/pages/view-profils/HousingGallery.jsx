import { House, MapPin } from "lucide-react";

export default function HousingGallery({ profile })
{
    return (
        <div className="border border-line rounded-2xl p-5">

            <h2 className="flex items-center gap-3 text-lg font-semibold text-primary">
                <House size={24}/>
                Housing details
            </h2>

            {profile.housingPhoto.length > 0 && (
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

            <p className="flex min-w-0 items-center gap-2 mt-4 wrap-anywhere">
                <MapPin size={20} className="shrink-0 text-primary"/>
                {profile.neighborhood}, {profile.city}
            </p>

            <div className="border-t border-line mt-4 pt-4">
                <h2 className="font-semibold">
                    About the place
                </h2>

                <p className="text-foreground-secondary mt-2 wrap-anywhere">
                    {profile.housingDescription || "No description available"}
                </p>
            </div>

        </div>
    );
}